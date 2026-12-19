#!/usr/bin/env bun
/**
 * Stages Elide's Python build kit (LLVM archive/object tools, host sysroot + libc++ headers,
 * bundled Rust, and generic wrapper scripts under `libexec/tools/`) into an Elide distribution's
 * `lib/llvm/toolchain` directory.
 *
 * Mirrors `elide-dev/runtime/tools/nativetools/python-build-kit.mts` so `python-packages` CI runs
 * strictly against Elide's bundled toolchain with zero external host compilers or headers.
 */
import { existsSync } from "node:fs";
import { cp, mkdir, readdir, writeFile } from "node:fs/promises";
import { dirname, join, relative } from "node:path";

export const KIT_BUNDLE_VERSION = "2026.11.7";
export const KIT_BUNDLE_SHA256: Record<string, string> = {
  "linux-amd64": "697cb494450d47630629e5ac905bca8400611030361305e32b86eb818ae407a5",
  "linux-arm64": "ed353fbc779d2179de2c0631c6e1de56fe9ebda3a981460d01d34239da4058a8",
};

const BINARIES = ["llvm-ar", "llvm-ranlib", "llvm-nm", "llvm-objcopy", "llvm-strip"] as const;

export function kitBundleUrl(arch: string): { url: string; sha256: string; filename: string } {
  const key = `linux-${arch}`;
  const sha256 = KIT_BUNDLE_SHA256[key];
  if (!sha256) {
    throw new Error(`Unsupported Python build kit target: ${key} (expected linux-amd64 or linux-arm64)`);
  }
  const filename = `elide-toolchain-${KIT_BUNDLE_VERSION}-${key}.tar.xz`;
  return {
    url: `https://github.com/elide-dev/toolchain/releases/download/v${KIT_BUNDLE_VERSION}/${filename}`,
    sha256,
    filename,
  };
}

export async function stagePythonBuildKit(bundleHome: string, toolchainDir: string): Promise<void> {
  if (existsSync(join(toolchainDir, "libexec", "tools", "cc"))) {
    return;
  }
  if (!existsSync(join(bundleHome, "rust", "bin", "cargo"))) {
    throw new Error(`Toolchain bundle at ${bundleHome} does not contain rust/bin/cargo`);
  }
  const triple = (await readdir(join(toolchainDir, "bin")))
    .filter((name) => name.endsWith(".cfg"))
    .map((name) => name.slice(0, -".cfg".length))
    .find((name) => !name.endsWith("-musl"));
  if (!triple) {
    throw new Error(`No staged native toolchain triple (*.cfg) found in ${join(toolchainDir, "bin")}`);
  }

  const copy = async (subpath: string): Promise<void> => {
    await mkdir(dirname(join(toolchainDir, subpath)), { recursive: true });
    await cp(join(bundleHome, subpath), join(toolchainDir, subpath), {
      recursive: true,
      verbatimSymlinks: true,
      filter: (from) => !/^rust\/lib\/rustlib\/[^/]+-musl(?:\/|$)/.test(relative(bundleHome, from).replaceAll("\\", "/")),
    });
  };

  for (const name of BINARIES) await copy(join("bin", name));
  await copy(join("sysroot", triple));
  for (const subpath of [join("include", "c++"), join("include", triple, "c++")]) {
    if (existsSync(join(bundleHome, subpath))) await copy(subpath);
  }
  for (const subpath of ["rust/bin/rustc", "rust/bin/cargo", "rust/lib"]) {
    await copy(subpath);
  }

  const linux = !triple.includes("-apple-");
  const sysroot = linux ? ` --sysroot="$root/sysroot/${triple}"` : "";
  const ownLinker = linux
    ? 'for arg; do\n  shift\n  case "$arg" in -B*/gcc-ld) ;; *) set -- "$@" "$arg" ;; esac\ndone\n'
    : "";
  const tools: Record<string, string> = {
    cc: `${triple}-clang`,
    gcc: `${triple}-clang`,
    clang: `${triple}-clang`,
    "c++": `${triple}-clang++`,
    "g++": `${triple}-clang++`,
    "clang++": `${triple}-clang++`,
    ld: triple.includes("-apple-") ? "ld64.lld" : "ld.lld",
    ar: "llvm-ar",
    ranlib: "llvm-ranlib",
    nm: "llvm-nm",
    objcopy: "llvm-objcopy",
    strip: "llvm-strip",
  };
  for (const name of BINARIES) tools[name] = name;

  const toolsDir = join(toolchainDir, "libexec", "tools");
  await mkdir(toolsDir, { recursive: true });
  for (const [name, target] of Object.entries(tools)) {
    const isCompiler = target.includes("-clang");
    const flags = isCompiler ? sysroot : linux && target === "llvm-strip" ? " --keep-section=.comment" : "";
    await writeFile(
      join(toolsDir, name),
      `#!/bin/sh\nroot="$(cd "$(dirname "$0")/../.." && pwd)"\n${isCompiler ? ownLinker : ""}exec "$root/bin/${target}"${flags} "$@"\n`,
      { mode: 0o755 },
    );
  }
}

if (import.meta.main) {
  const [cmd, arg1, arg2] = Bun.argv.slice(2);
  if (cmd === "url") {
    if (!arg1) {
      console.error("usage: bun bin/stage-python-build-kit.ts url <amd64|arm64>");
      process.exit(2);
    }
    const info = kitBundleUrl(arg1);
    console.log(`${info.url} ${info.sha256}`);
  } else if (cmd === "stage") {
    if (!arg1 || !arg2) {
      console.error("usage: bun bin/stage-python-build-kit.ts stage <bundle-home> <elide-toolchain-dir>");
      process.exit(2);
    }
    await stagePythonBuildKit(arg1, arg2);
  } else {
    console.error("usage: bun bin/stage-python-build-kit.ts <url|stage> ...");
    process.exit(2);
  }
}
