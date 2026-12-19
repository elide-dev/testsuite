import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import picomatch from "picomatch";
import { parse } from "smol-toml";
import type { Adapter, AdapterContext } from "./types";
import type { TestResult } from "../results/schema";
import { compileFilter, hasFilter } from "../filter";
import { runTaskPool } from "./pool";
import { runProcess } from "./process";

export interface PythonPackageSpec {
  name: string;
  requirement: string;
  group: string;
  importModule: string;
  smoke: string;
  native: boolean;
  nativeDist?: string;
}

export interface PythonPackagesSettings {
  manifest: string;
  installTimeoutMs: number;
  importTimeoutMs: number;
  maxShards: number;
  nativeBuilds: boolean;
  isolateCache: boolean;
  requireNativeBuild: boolean;
  extraUvArgs: string[];
}

const DEFAULT_INSTALL_TIMEOUT_MS = 20 * 60_000;
const DEFAULT_IMPORT_TIMEOUT_MS = 2 * 60_000;
const PYTHON_NOT_INSTALLED_RE = /Python (?:support|tooling) is not installed/;
const BUILT_LINE_RE = /^\s+Built ([^\s=@]+)/;
const MAX_TAIL_LINES = 400;

export function normalizePackageName(name: string): string {
  return name.replace(/[-_.]+/g, "-").toLowerCase();
}

export function packageTestId(spec: Pick<PythonPackageSpec, "group" | "name">): string {
  return `${spec.group}/${spec.name}`;
}

export function loadPythonPackagesManifest(path: string): PythonPackageSpec[] {
  const raw = parse(readFileSync(path, "utf8")) as {
    package?: Array<Record<string, unknown>>;
  };
  const specs: PythonPackageSpec[] = [];
  const seen = new Set<string>();
  for (const entry of raw.package ?? []) {
    const name = String(entry.name ?? "").trim();
    const group = String(entry.group ?? "").trim();
    if (!name) throw new Error(`python-packages manifest entry missing name (${path})`);
    if (!group) throw new Error(`python-packages manifest entry '${name}' missing group (${path})`);
    const requirement = String(entry.requirement ?? name).trim();
    const importModule = String(entry.import ?? name.replace(/-/g, "_")).trim();
    const smoke = String(entry.smoke ?? `import ${importModule}`).trim();
    const native = Boolean(entry.native ?? false);
    const rawNativeDist = entry.native_dist ?? entry.nativeDist;
    const nativeDist = typeof rawNativeDist === "string" && rawNativeDist.trim() ? rawNativeDist.trim() : undefined;
    const id = packageTestId({ group, name });
    if (seen.has(id)) throw new Error(`duplicate python-packages manifest entry: ${id}`);
    seen.add(id);
    specs.push({ name, requirement, group, importModule, smoke, native, ...(nativeDist ? { nativeDist } : {}) });
  }
  return specs;
}

export function selectPythonPackages(
  specs: PythonPackageSpec[],
  includeGlobs: string[],
  filterPatterns: string[] | undefined,
  skipGlobs: string[],
): { selected: PythonPackageSpec[]; skipped: PythonPackageSpec[] } {
  const includeMatchers = includeGlobs.map((glob) => picomatch(glob));
  const skipMatchers = skipGlobs.map((glob) => picomatch(glob));
  const filterMatcher = hasFilter(filterPatterns) ? compileFilter(filterPatterns) : null;

  const selected: PythonPackageSpec[] = [];
  const skipped: PythonPackageSpec[] = [];

  for (const spec of specs) {
    const id = packageTestId(spec);
    if (includeMatchers.length > 0 && !includeMatchers.some((m) => m(id) || m(spec.name) || m(spec.group))) {
      continue;
    }
    if (filterMatcher && !filterMatcher(id) && !filterMatcher(spec.name)) {
      continue;
    }
    if (skipMatchers.some((m) => m(id))) {
      skipped.push(spec);
      continue;
    }
    selected.push(spec);
  }
  return { selected, skipped };
}

export function parseBuiltPackages(output: string): string[] {
  const built = new Set<string>();
  for (const line of output.split(/\r?\n/)) {
    const match = BUILT_LINE_RE.exec(line);
    if (match?.[1]) built.add(normalizePackageName(match[1]));
  }
  return [...built];
}

export function findInstalledNativeModules(sitePackagesDir: string): string[] {
  if (!existsSync(sitePackagesDir)) return [];
  const nativeFiles: string[] = [];
  for (const entry of readdirSync(sitePackagesDir)) {
    if (!entry.endsWith(".dist-info")) continue;
    const recordPath = join(sitePackagesDir, entry, "RECORD");
    if (!existsSync(recordPath)) continue;
    const record = readFileSync(recordPath, "utf8");
    for (const line of record.split(/\r?\n/)) {
      const file = line.split(",")[0];
      if (file && /\.(?:so(?:\.\d+)*|dylib|pyd)$/.test(file)) {
        nativeFiles.push(file);
      }
    }
  }
  return nativeFiles;
}

export function findMissingPythonBuildKit(elidePath: string): string | null {
  let resolved = elidePath;
  try {
    resolved = realpathSync(elidePath);
  } catch {
    return null;
  }
  const binDir = dirname(resolved);
  for (const root of [dirname(binDir), binDir]) {
    const toolchainDir = join(root, "lib", "llvm", "toolchain");
    if (existsSync(toolchainDir)) {
      const kitCc = join(toolchainDir, "libexec", "tools", "cc");
      return existsSync(kitCc) ? null : kitCc;
    }
  }
  return null;
}

export function summarizeFailure(stage: "install" | "import" | "verify", exitCode: number, output: string): string {
  const lines = output
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const priority = [
    /^error:/i,
    /^× /,
    /ModuleNotFoundError:/,
    /ImportError:/,
    /OSError:/,
    /SyntaxError:/,
    /RuntimeError:/,
    /AssertionError/,
    /not built by Elide's toolchain/,
    /No solution found/,
    /Failed to build/,
    /building Python packages from source needs/,
  ];
  for (const re of priority) {
    const hit = lines.findLast((l) => re.test(l));
    if (hit) return `[${stage}] ${hit.slice(0, 260)}`;
  }
  const tail = lines.slice(-3).join(" | ");
  return `[${stage}] exited ${exitCode}${tail ? `: ${tail.slice(0, 240)}` : ""}`;
}

export function readSettings(ctx: AdapterContext): PythonPackagesSettings {
  const s = ctx.settings;
  const manifest = typeof s.manifest === "string" ? s.manifest : join(ctx.repoRoot, "manifests/python-packages.toml");
  const installTimeoutMs =
    typeof s.installTimeoutMs === "number" && s.installTimeoutMs > 0
      ? s.installTimeoutMs
      : typeof s.timeoutMs === "number" && s.timeoutMs > 0
        ? s.timeoutMs
        : DEFAULT_INSTALL_TIMEOUT_MS;
  const importTimeoutMs =
    typeof s.importTimeoutMs === "number" && s.importTimeoutMs > 0 ? s.importTimeoutMs : DEFAULT_IMPORT_TIMEOUT_MS;
  const maxShards = typeof s.maxShards === "number" && s.maxShards > 0 ? Math.trunc(s.maxShards) : 1;
  const nativeBuilds = s.nativeBuilds !== false;
  const isolateCache = Boolean(s.isolateCache ?? false);
  const requireNativeBuild = Boolean(s.requireNativeBuild ?? false);
  const extraUvArgs = Array.isArray(s.extraUvArgs) ? s.extraUvArgs.map(String) : [];
  return {
    manifest,
    installTimeoutMs,
    importTimeoutMs,
    maxShards,
    nativeBuilds,
    isolateCache,
    requireNativeBuild,
    extraUvArgs,
  };
}

function buildIsolatedEnv(homeDir: string, cacheDir: string, nativeBuilds: boolean): Record<string, string | undefined> {
  // Neutralize host compiler/Rust/Python vars since `runProcess` merges with `process.env`.
  const cleared: Record<string, string | undefined> = {};
  for (const key of Object.keys(process.env)) {
    cleared[key] = undefined;
  }
  const env: Record<string, string | undefined> = {
    ...cleared,
    PATH: "/usr/bin:/bin",
    HOME: homeDir,
    TMPDIR: process.env.TMPDIR ?? "/tmp",
    NO_COLOR: "1",
    UV_CACHE_DIR: cacheDir,
    XDG_CACHE_HOME: join(cacheDir, "xdg"),
  };
  if (nativeBuilds) env.ELIDE_PYTHON_NATIVE_BUILDS = "1";
  if (process.platform === "darwin" && process.env.SDKROOT) {
    env.SDKROOT = process.env.SDKROOT;
  }
  for (const key of ["HTTP_PROXY", "HTTPS_PROXY", "NO_PROXY", "SSL_CERT_FILE", "SSL_CERT_DIR", "UV_INDEX_URL"]) {
    if (process.env[key]) env[key] = process.env[key];
  }
  return env;
}

export async function runPackageCheck(
  elidePath: string,
  spec: PythonPackageSpec,
  workRoot: string,
  sharedCacheDir: string,
  settings: PythonPackagesSettings,
): Promise<TestResult> {
  const id = packageTestId(spec);
  const slug = normalizePackageName(spec.name);
  const dirSlug = `${spec.group.replace(/[^a-zA-Z0-9._-]+/g, "-")}--${slug}`;
  const projectDir = join(workRoot, "projects", dirSlug);
  const homeDir = join(workRoot, "homes", dirSlug);
  const cacheDir = settings.isolateCache ? join(sharedCacheDir, "isolated", dirSlug) : sharedCacheDir;

  rmSync(projectDir, { recursive: true, force: true });
  rmSync(homeDir, { recursive: true, force: true });
  mkdirSync(projectDir, { recursive: true });
  mkdirSync(homeDir, { recursive: true });
  mkdirSync(cacheDir, { recursive: true });

  writeFileSync(
    join(projectDir, "pyproject.toml"),
    `[project]\nname = "matrix-${slug}"\nversion = "0.0.0"\n`,
  );

  const env = buildIsolatedEnv(homeDir, cacheDir, settings.nativeBuilds);
  const started = performance.now();

  try {
    const builtSet = new Set<string>();
    const installTail: string[] = [];
    let pythonNotInstalled = false;
    const onInstallLine = (line: string): void => {
      if (PYTHON_NOT_INSTALLED_RE.test(line)) pythonNotInstalled = true;
      const m = BUILT_LINE_RE.exec(line);
      if (m?.[1]) builtSet.add(normalizePackageName(m[1]));
      installTail.push(line);
      if (installTail.length > MAX_TAIL_LINES) installTail.shift();
    };

    const installRes = await runProcess(
      [elidePath, "uv", "install", ...settings.extraUvArgs, spec.requirement],
      {
        cwd: projectDir,
        env,
        timeoutMs: settings.installTimeoutMs,
        maxOutputBytes: 256_000,
        onStdoutLine: onInstallLine,
        onStderrLine: onInstallLine,
      },
    );
    const installOutput = installTail.length > 0 ? installTail.join("\n") : `${installRes.stdout}\n${installRes.stderr}`;
    if (pythonNotInstalled || PYTHON_NOT_INSTALLED_RE.test(installOutput)) {
      throw new Error(`Elide binary at ${elidePath} does not have Python support installed`);
    }

    const builtPackages = [...builtSet];
    const targetNativeDist = normalizePackageName(spec.nativeDist ?? spec.name);
    const builtTargetFromSource = builtPackages.includes(targetNativeDist);

    if (installRes.timedOut) {
      return {
        kind: "test",
        id,
        status: "error",
        durationMs: Math.round(performance.now() - started),
        message: `[install] timed out after ${Math.round(settings.installTimeoutMs / 1000)}s`,
        meta: {
          suite: "python-packages",
          category: spec.group,
          package: spec.name,
          stage: "install",
          builtPackages,
          builtFromSource: builtTargetFromSource,
        },
      };
    }

    if (installRes.exitCode !== 0) {
      return {
        kind: "test",
        id,
        status: "fail",
        durationMs: Math.round(performance.now() - started),
        message: summarizeFailure("install", installRes.exitCode, installOutput),
        meta: {
          suite: "python-packages",
          category: spec.group,
          package: spec.name,
          stage: "install",
          builtPackages,
          builtFromSource: builtTargetFromSource,
        },
      };
    }

    const sitePackages = join(projectDir, ".dev/dependencies/pypi/site-packages");
    const nativeModules = findInstalledNativeModules(sitePackages);

    if (settings.requireNativeBuild && spec.native && !builtTargetFromSource) {
      return {
        kind: "test",
        id,
        status: "fail",
        durationMs: Math.round(performance.now() - started),
        message: `[verify] ${spec.nativeDist ?? spec.name} was not built from source`,
        meta: {
          suite: "python-packages",
          category: spec.group,
          package: spec.name,
          stage: "verify",
          builtPackages,
          builtFromSource: false,
          nativeModulesCount: nativeModules.length,
        },
      };
    }

    const importTail: string[] = [];
    const onImportLine = (line: string): void => {
      importTail.push(line);
      if (importTail.length > MAX_TAIL_LINES) importTail.shift();
    };
    const importRes = await runProcess(
      [elidePath, "python", "-c", spec.smoke],
      {
        cwd: projectDir,
        env,
        timeoutMs: settings.importTimeoutMs,
        maxOutputBytes: 128_000,
        onStdoutLine: onImportLine,
        onStderrLine: onImportLine,
      },
    );
    const importOutput = importTail.length > 0 ? importTail.join("\n") : `${importRes.stdout}\n${importRes.stderr}`;
    const durationMs = Math.round(performance.now() - started);

    if (importRes.timedOut) {
      return {
        kind: "test",
        id,
        status: "error",
        durationMs,
        message: `[import] timed out after ${Math.round(settings.importTimeoutMs / 1000)}s`,
        meta: {
          suite: "python-packages",
          category: spec.group,
          package: spec.name,
          stage: "import",
          builtPackages,
          builtFromSource: builtTargetFromSource,
          nativeModulesCount: nativeModules.length,
        },
      };
    }

    if (importRes.exitCode !== 0) {
      return {
        kind: "test",
        id,
        status: "fail",
        durationMs,
        message: summarizeFailure("import", importRes.exitCode, importOutput),
        meta: {
          suite: "python-packages",
          category: spec.group,
          package: spec.name,
          stage: "import",
          builtPackages,
          builtFromSource: builtTargetFromSource,
          nativeModulesCount: nativeModules.length,
        },
      };
    }

    return {
      kind: "test",
      id,
      status: "pass",
      durationMs,
      meta: {
        suite: "python-packages",
        category: spec.group,
        package: spec.name,
        stage: "ok",
        builtPackages,
        builtFromSource: builtTargetFromSource,
        nativeModulesCount: nativeModules.length,
      },
    };
  } finally {
    rmSync(projectDir, { recursive: true, force: true });
    rmSync(homeDir, { recursive: true, force: true });
    if (settings.isolateCache) {
      rmSync(cacheDir, { recursive: true, force: true });
    }
  }
}

const TIER_LABELS: Record<string, string> = {
  "tier1-pure-and-web": "Tier 1: Pure Python & Web",
  "tier2-core-native": "Tier 2: Core Native",
  "tier3-scientific-ml": "Tier 3: Scientific & ML",
  "tier4-heavy-ml-and-runtime": "Tier 4: Heavy ML & Runtimes",
};

function formatTierLabel(group: string): string {
  return TIER_LABELS[group] ?? (group || "-");
}

function escapeMdCell(text: string): string {
  return text.replace(/\|/g, "\\|").replace(/\s+/g, " ").trim();
}

export function formatFailureReason(message: string | undefined, stage: string): string {
  let text = (message ?? "").replace(/\s+/g, " ").trim();
  if (!text) return "-";

  // Strip leading `[install] ` / `[import] ` / `[timeout] ` tag because Stage has its own column.
  if (stage && text.startsWith(`[${stage}]`)) {
    text = text.slice(stage.length + 2).trim();
  } else {
    text = text.replace(/^\[(install|import|timeout)\]\s*/i, "");
  }

  // Drop uv's generic boilerplate hint.
  text = text.replace(/\s*\|\s*hint:\s*Build failures usually indicate a problem with the package or the build environment\.?$/i, "").trim();

  // Surface transitive dependency build failures clearly instead of burying them after `ninja: build stopped`.
  const depMatch = text.match(/^(.*?)\s*\|\s*hint:\s*`([^`]+)`\s*\(v([^)]+)\)\s+was included because\s+`[^`]+`\s*(?:\([^)]+\)\s*)?depends on\s+`[^`]+`(.*)$/i);
  if (depMatch) {
    const lead = depMatch[1]!.replace(/^exited \d+:\s*/i, "").replace(/:\s*subcommand failed\.?$/i, "").trim();
    const dep = `${depMatch[2]}==${depMatch[3]}`;
    text = lead ? `Failed building dependency \`${dep}\` (${lead})` : `Failed building dependency \`${dep}\``;
  } else {
    text = text.replace(/^error:\s*/i, "").replace(/^exited \d+:\s*/i, "").trim();
  }

  const MAX_REASON_LEN = 140;
  if (text.length > MAX_REASON_LEN) {
    text = `${text.slice(0, MAX_REASON_LEN - 1).trimEnd()}…`;
  }
  return escapeMdCell(text);
}

export function renderPackagesMatrixMd(results: TestResult[]): string {
  const working = results.filter((r) => r.status === "pass");
  const failing = results.filter((r) => r.status === "fail" || r.status === "error");
  const skipped = results.filter((r) => r.status === "skip");
  const total = results.length;
  const pct = total > 0 ? ((working.length / total) * 100).toFixed(1) : "0.0";

  const summaryParts = [`${working.length} working`, `${failing.length} failing`];
  if (skipped.length > 0) summaryParts.push(`${skipped.length} skipped`);

  const lines: string[] = [
    "# Python Package Compatibility Matrix",
    "",
    `**${working.length} / ${total} passing (${pct}%)** — ${summaryParts.join(" · ")}`,
    "",
    "## Summary by Tier",
    "",
    skipped.length > 0
      ? "| Tier | Working | Failing | Skipped | Total | Pass Rate |"
      : "| Tier | Working | Failing | Total | Pass Rate |",
    skipped.length > 0 ? "|---|---:|---:|---:|---:|---:|" : "|---|---:|---:|---:|---:|",
  ];

  // Preserve manifest group order while aggregating counts per tier.
  const tierOrder: string[] = [];
  const tierStats = new Map<string, { pass: number; fail: number; skip: number }>();
  for (const r of results) {
    const group = String(r.meta?.category ?? "");
    let entry = tierStats.get(group);
    if (!entry) {
      entry = { pass: 0, fail: 0, skip: 0 };
      tierStats.set(group, entry);
      tierOrder.push(group);
    }
    if (r.status === "pass") entry.pass++;
    else if (r.status === "skip") entry.skip++;
    else entry.fail++;
  }

  for (const group of tierOrder) {
    const s = tierStats.get(group)!;
    const tTotal = s.pass + s.fail + s.skip;
    const tPct = tTotal > 0 ? `${((s.pass / tTotal) * 100).toFixed(1)}%` : "0.0%";
    const label = escapeMdCell(formatTierLabel(group));
    lines.push(
      skipped.length > 0
        ? `| ${label} | ${s.pass} | ${s.fail} | ${s.skip} | ${tTotal} | ${tPct} |`
        : `| ${label} | ${s.pass} | ${s.fail} | ${tTotal} | ${tPct} |`,
    );
  }
  lines.push(
    skipped.length > 0
      ? `| **Total** | **${working.length}** | **${failing.length}** | **${skipped.length}** | **${total}** | **${pct}%** |`
      : `| **Total** | **${working.length}** | **${failing.length}** | **${total}** | **${pct}%** |`,
  );

  lines.push("", `## ✅ Working (${working.length})`, "");
  if (working.length === 0) {
    lines.push("_None_");
  } else {
    lines.push("| Package | Tier | Source Build | Native Ext | Time |", "|---|---|---:|---:|---:|");
    for (const r of working) {
      const pkg = escapeMdCell(String(r.meta?.package ?? r.id));
      const tier = escapeMdCell(formatTierLabel(String(r.meta?.category ?? "")));
      const builtList = Array.isArray(r.meta?.builtPackages) ? (r.meta.builtPackages as string[]) : [];
      const built = r.meta?.builtFromSource ? "yes" : builtList.length > 0 ? `deps (${builtList.length})` : "no";
      const nativeCount = typeof r.meta?.nativeModulesCount === "number" ? String(r.meta.nativeModulesCount) : "-";
      const sec = r.durationMs !== undefined ? `${(r.durationMs / 1000).toFixed(1)}s` : "-";
      lines.push(`| \`${pkg}\` | ${tier} | ${built} | ${nativeCount} | ${sec} |`);
    }
  }

  lines.push("", `## ❌ Failing (${failing.length})`, "");
  if (failing.length === 0) {
    lines.push("_None_");
  } else {
    lines.push("| Package | Tier | Stage | Time | Reason |", "|---|---|---|---:|---|");
    for (const r of failing) {
      const pkg = escapeMdCell(String(r.meta?.package ?? r.id));
      const tier = escapeMdCell(formatTierLabel(String(r.meta?.category ?? "")));
      const stage = String(r.meta?.stage ?? (r.message?.match(/^\[(install|import|timeout)\]/i)?.[1] ?? "fail")).toLowerCase();
      const sec = r.durationMs !== undefined ? `${(r.durationMs / 1000).toFixed(1)}s` : "-";
      const reason = formatFailureReason(r.message, stage);
      lines.push(`| \`${pkg}\` | ${tier} | \`${escapeMdCell(stage)}\` | ${sec} | ${reason} |`);
    }
  }

  if (skipped.length > 0) {
    lines.push("", `## ⏭️ Skipped (${skipped.length})`, "", "| Package | Tier |", "|---|---|");
    for (const r of skipped) {
      const pkg = escapeMdCell(String(r.meta?.package ?? r.id));
      const tier = escapeMdCell(formatTierLabel(String(r.meta?.category ?? "")));
      lines.push(`| \`${pkg}\` | ${tier} |`);
    }
  }

  return `${lines.join("\n")}\n`;
}

export const pythonPackagesAdapter: Adapter = {
  id: "python-packages",
  kind: "test",

  async *run(ctx: AdapterContext): AsyncIterable<TestResult> {
    const settings = readSettings(ctx);
    const allSpecs = loadPythonPackagesManifest(settings.manifest);
    const { selected, skipped } = selectPythonPackages(allSpecs, ctx.include, ctx.filter, ctx.skipGlobs);

    for (const spec of skipped) {
      yield {
        kind: "test",
        id: packageTestId(spec),
        status: "skip",
        durationMs: 0,
        meta: {
          suite: "python-packages",
          category: spec.group,
          package: spec.name,
        },
      };
    }

    if (selected.length === 0) return;

    // Keep uv's build cache under os.tmpdir() (outside any repo checkout) so Cargo builds inside
    // unpacked sdists cannot walk upward and pick up an unrelated workspace `Cargo.toml`.
    const workRoot = join(ctx.workspacePath, "packages-run");
    const sharedCacheDir = mkdtempSync(join(tmpdir(), "elide-py-pkgs-cache-"));
    const probeHome = join(workRoot, "preflight-home");
    rmSync(probeHome, { recursive: true, force: true });
    mkdirSync(probeHome, { recursive: true });

    try {
      if (settings.nativeBuilds) {
        const missingKitCc = findMissingPythonBuildKit(ctx.elidePath);
        if (missingKitCc) {
          throw new Error(
            `Elide at ${ctx.elidePath} does not have the Python build kit staged (missing ${missingKitCc}); use docker/python-packages.Dockerfile or bin/stage-python-build-kit.ts, or set nativeBuilds = false`,
          );
        }
      }

      // Preflight Python + uv tooling under the same isolated environment used for package builds
      // so a non-Python or misconfigured Elide fails fast instead of failing N packages.
      const probeEnv = buildIsolatedEnv(probeHome, sharedCacheDir, settings.nativeBuilds);
      const pythonProbe = await runProcess([ctx.elidePath, "python", "-c", "import sys; print(sys.version)"], {
        cwd: ctx.workspacePath,
        env: probeEnv,
        timeoutMs: 30_000,
      });
      if (pythonProbe.exitCode !== 0 || PYTHON_NOT_INSTALLED_RE.test(pythonProbe.stdout + pythonProbe.stderr)) {
        throw new Error(
          `Elide Python preflight failed (exit ${pythonProbe.exitCode}): ${(pythonProbe.stderr || pythonProbe.stdout).trim()}`,
        );
      }

      const uvProbe = await runProcess([ctx.elidePath, "uv", "list"], {
        cwd: probeHome,
        env: probeEnv,
        timeoutMs: 30_000,
      });
      if (uvProbe.exitCode !== 0 || PYTHON_NOT_INSTALLED_RE.test(uvProbe.stdout + uvProbe.stderr)) {
        throw new Error(
          `Elide uv preflight failed (exit ${uvProbe.exitCode}): ${(uvProbe.stderr || uvProbe.stdout).trim()}`,
        );
      }

      const concurrency = Math.max(1, Math.min(ctx.threads, settings.maxShards));
      yield* runTaskPool(selected, concurrency, async (spec) => {
        const result = await runPackageCheck(ctx.elidePath, spec, workRoot, sharedCacheDir, settings);
        return [result];
      });
    } finally {
      rmSync(probeHome, { recursive: true, force: true });
      rmSync(sharedCacheDir, { recursive: true, force: true });
    }
  },

  async reports(_ctx, results): Promise<Record<string, string>> {
    const tests = results.filter((r): r is TestResult => r.kind === "test");
    return { "packages-matrix.md": renderPackagesMatrixMd(tests) };
  },
};
