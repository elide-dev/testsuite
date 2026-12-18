import { test, expect } from "bun:test";
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  findInstalledNativeModules,
  loadPythonPackagesManifest,
  parseBuiltPackages,
  pythonPackagesAdapter,
  renderPackagesMatrixMd,
  selectPythonPackages,
  summarizeFailure,
} from "./python-packages";
import type { AdapterContext } from "./types";
import type { TestResult } from "../results/schema";

const REPO_ROOT = resolve(import.meta.dir, "../../..");

test("loads the checked-in python-packages manifest with all 45 packages", () => {
  const specs = loadPythonPackagesManifest(join(REPO_ROOT, "manifests/python-packages.toml"));
  expect(specs.length).toBe(45);
  const spectator = specs.find((s) => s.name === "netflix-spectator-py");
  expect(spectator).toBeDefined();
  expect(spectator!.importModule).toBe("spectator");
  const sklearn = specs.find((s) => s.name === "scikit-learn");
  expect(sklearn).toBeDefined();
  expect(sklearn!.importModule).toBe("sklearn");
  expect(sklearn!.native).toBe(true);
  const pydantic = specs.find((s) => s.name === "pydantic");
  expect(pydantic?.nativeDist).toBe("pydantic-core");
  const fastapi = specs.find((s) => s.name === "fastapi");
  expect(fastapi?.nativeDist).toBe("pydantic-core");
});

test("selectPythonPackages honors include globs, --filter patterns, and id-only skipGlobs", () => {
  const specs = loadPythonPackagesManifest(join(REPO_ROOT, "manifests/python-packages.toml"));
  const { selected, skipped } = selectPythonPackages(
    specs,
    ["tier2-core-native/*"],
    ["numpy", "pandas"],
    ["*/pandas"],
  );
  expect(selected.map((s) => s.name)).toEqual(["numpy"]);
  expect(skipped.map((s) => s.name)).toEqual(["pandas"]);

  // Bare package/group names without `group/` must not skip, matching expectations/compare.ts.
  const bareSkip = selectPythonPackages(specs, ["tier2-core-native/*"], ["numpy"], ["numpy", "tier2-core-native"]);
  expect(bareSkip.selected.map((s) => s.name)).toEqual(["numpy"]);
  expect(bareSkip.skipped).toEqual([]);
});

test("parseBuiltPackages normalizes built wheel names from uv output", () => {
  const output = `
Resolved 3 packages in 1.2s
      Built pydantic-core==2.41.5
      Built Some_Pkg==1.0.0
Installed 3 packages in 12ms
`;
  expect(parseBuiltPackages(output)).toEqual(["pydantic-core", "some-pkg"]);
});

test("summarizeFailure extracts concise actionable error lines", () => {
  const installOut = "Resolved 1 package\n  × Failed to build `foo==1.0`\nerror: clang exited with status 1\n";
  expect(summarizeFailure("install", 1, installOut)).toBe("[install] error: clang exited with status 1");
  const importOut = "Traceback (most recent call last):\nModuleNotFoundError: No module named 'foo'\n";
  expect(summarizeFailure("import", 1, importOut)).toBe("[import] ModuleNotFoundError: No module named 'foo'");
  const chained = "ImportError: earlier failure\nDuring handling of the above exception:\nImportError: final root cause\n";
  expect(summarizeFailure("import", 1, chained)).toBe("[import] ImportError: final root cause");
});

test("findInstalledNativeModules finds .so and .dylib entries in dist-info RECORD", () => {
  const dir = mkdtempSync(join(tmpdir(), "py-pkgs-native-"));
  try {
    const info = join(dir, "demo-1.0.dist-info");
    mkdirSync(info, { recursive: true });
    writeFileSync(
      join(info, "RECORD"),
      "demo/__init__.py,sha256=abc,10\ndemo/_ext.graalpy313-darwin.so,sha256=def,99\n",
    );
    expect(findInstalledNativeModules(dir)).toEqual(["demo/_ext.graalpy313-darwin.so"]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("adapter runs fake elide binary, records pass/fail/skip and renders matrix markdown", async () => {
  const dir = mkdtempSync(join(tmpdir(), "py-pkgs-adapter-"));
  try {
    const manifestPath = join(dir, "manifest.toml");
    writeFileSync(
      manifestPath,
      `
[[package]]
name = "good-pkg"
group = "tier1"
import = "good_pkg"
native = true

[[package]]
name = "wrapper-pkg"
group = "tier1"
import = "wrapper_pkg"
native = true
native_dist = "wrapper-core"

[[package]]
name = "bad-import"
group = "tier1"
import = "bad_import"

[[package]]
name = "skipped-pkg"
group = "tier1"
import = "skipped_pkg"
`,
    );

    const fakeElide = join(dir, "fake-elide.sh");
    writeFileSync(
      fakeElide,
      `#!/bin/sh
if [ "$1" = "python" ]; then
  case "$3" in
    *"sys.version"*)
      # Preflight must run under the same isolated environment as package runs.
      [ "$ELIDE_PYTHON_NATIVE_BUILDS" = "1" ] || exit 9
      echo "3.13.0"; exit 0 ;;
    *"bad_import"*) echo "ImportError: missing symbol" >&2; exit 1 ;;
    *) exit 0 ;;
  esac
fi
if [ "$1" = "uv" ] && [ "$2" = "install" ]; then
  pkg="$3"
  mkdir -p .dev/dependencies/pypi/site-packages/"$pkg"-1.0.dist-info
  if [ "$pkg" = "good-pkg" ]; then
    echo "   Built good-pkg==1.0"
    printf "good_pkg/_native.so,sha256=1,2\\n" > .dev/dependencies/pypi/site-packages/"$pkg"-1.0.dist-info/RECORD
  elif [ "$pkg" = "wrapper-pkg" ]; then
    echo "   Built wrapper-core==2.0"
    printf "wrapper_core/_ext.so,sha256=1,2\\n" > .dev/dependencies/pypi/site-packages/"$pkg"-1.0.dist-info/RECORD
  else
    printf "bad_import/__init__.py,sha256=1,2\\n" > .dev/dependencies/pypi/site-packages/"$pkg"-1.0.dist-info/RECORD
  fi
  exit 0
fi
exit 2
`,
    );
    chmodSync(fakeElide, 0o755);

    const ctx: AdapterContext = {
      elide: { semver: "1.7.0", digest: "local" },
      elidePath: fakeElide,
      repoRoot: dir,
      suitePath: dir,
      include: [],
      skipGlobs: ["tier1/skipped-pkg"],
      threads: 1,
      settings: { manifest: manifestPath, nativeBuilds: true, requireNativeBuild: true },
      workspacePath: join(dir, "work"),
    };
    mkdirSync(ctx.workspacePath, { recursive: true });

    const results: TestResult[] = [];
    for await (const r of pythonPackagesAdapter.run(ctx)) {
      if (r.kind === "test") results.push(r);
    }
    const byId = new Map(results.map((r) => [r.id, r]));
    expect(byId.get("tier1/skipped-pkg")?.status).toBe("skip");
    expect(byId.get("tier1/good-pkg")?.status).toBe("pass");
    expect(byId.get("tier1/good-pkg")?.meta?.builtFromSource).toBe(true);
    expect(byId.get("tier1/good-pkg")?.meta?.nativeModulesCount).toBe(1);
    expect(byId.get("tier1/wrapper-pkg")?.status).toBe("pass");
    expect(byId.get("tier1/wrapper-pkg")?.meta?.builtFromSource).toBe(true);
    expect(byId.get("tier1/bad-import")?.status).toBe("fail");
    expect(byId.get("tier1/bad-import")?.message).toContain("[import] ImportError: missing symbol");

    const reports = await pythonPackagesAdapter.reports!(ctx, results);
    expect(reports["packages-matrix.md"]).toContain("| `good-pkg` | tier1 | pass | yes | 1 |");
    expect(reports["packages-matrix.md"]).toContain("| `bad-import` | tier1 | fail |");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
