import { expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { KIT_BUNDLE_VERSION, kitBundleUrl, stagePythonBuildKit } from "./stage-python-build-kit";

test("kitBundleUrl resolves linux amd64 and arm64 pinned archives", () => {
  const amd64 = kitBundleUrl("amd64");
  expect(amd64.url).toBe(
    `https://github.com/elide-dev/toolchain/releases/download/v${KIT_BUNDLE_VERSION}/elide-toolchain-${KIT_BUNDLE_VERSION}-linux-amd64.tar.xz`,
  );
  expect(amd64.sha256).toMatch(/^[0-9a-f]{64}$/);
  const arm64 = kitBundleUrl("arm64");
  expect(arm64.url).toContain("linux-arm64.tar.xz");
  expect(arm64.sha256).toMatch(/^[0-9a-f]{64}$/);
  expect(() => kitBundleUrl("riscv64")).toThrow(/Unsupported Python build kit target/);
});

test("stagePythonBuildKit stages binaries, sysroot, rust, and wrapper scripts without musl libs", async () => {
  const root = mkdtempSync(join(tmpdir(), "stage-pykit-"));
  try {
    const bundle = join(root, "bundle");
    const toolchain = join(root, "elide", "lib", "llvm", "toolchain");

    // Fake staged Elide toolchain with linux triple cfg.
    mkdirSync(join(toolchain, "bin"), { recursive: true });
    writeFileSync(join(toolchain, "bin", "x86_64-unknown-linux-gnu.cfg"), "");
    writeFileSync(join(toolchain, "bin", "x86_64-unknown-linux-musl.cfg"), "");

    // Fake downloaded toolchain bundle.
    for (const dir of [
      "bin",
      "sysroot/x86_64-unknown-linux-gnu/usr/include",
      "include/c++/v1",
      "rust/bin",
      "rust/lib/rustlib/x86_64-unknown-linux-gnu/lib",
      "rust/lib/rustlib/x86_64-unknown-linux-musl/lib",
    ]) {
      mkdirSync(join(bundle, dir), { recursive: true });
    }
    for (const bin of ["llvm-ar", "llvm-ranlib", "llvm-nm", "llvm-objcopy", "llvm-strip"]) {
      writeFileSync(join(bundle, "bin", bin), "bin");
    }
    writeFileSync(join(bundle, "sysroot/x86_64-unknown-linux-gnu/usr/include/stdlib.h"), "/* ok */");
    writeFileSync(join(bundle, "include/c++/v1/vector"), "/* ok */");
    writeFileSync(join(bundle, "rust/bin/rustc"), "rustc");
    writeFileSync(join(bundle, "rust/bin/cargo"), "cargo");
    writeFileSync(join(bundle, "rust/lib/rustlib/x86_64-unknown-linux-gnu/lib/libstd.rlib"), "gnu");
    writeFileSync(join(bundle, "rust/lib/rustlib/x86_64-unknown-linux-musl/lib/libstd.rlib"), "musl");

    await stagePythonBuildKit(bundle, toolchain);

    expect(existsSync(join(toolchain, "bin", "llvm-ar"))).toBe(true);
    expect(existsSync(join(toolchain, "sysroot/x86_64-unknown-linux-gnu/usr/include/stdlib.h"))).toBe(true);
    expect(existsSync(join(toolchain, "include/c++/v1/vector"))).toBe(true);
    expect(existsSync(join(toolchain, "rust/bin/cargo"))).toBe(true);
    expect(existsSync(join(toolchain, "rust/lib/rustlib/x86_64-unknown-linux-gnu/lib/libstd.rlib"))).toBe(true);
    expect(existsSync(join(toolchain, "rust/lib/rustlib/x86_64-unknown-linux-musl"))).toBe(false);

    const ccWrapper = readFileSync(join(toolchain, "libexec/tools/cc"), "utf8");
    expect(ccWrapper).toContain('exec "$root/bin/x86_64-unknown-linux-gnu-clang" --sysroot="$root/sysroot/x86_64-unknown-linux-gnu" "$@"');
    expect(ccWrapper).toContain("-B*/gcc-ld");

    const stripWrapper = readFileSync(join(toolchain, "libexec/tools/strip"), "utf8");
    expect(stripWrapper).toContain("--keep-section=.comment");

    // Re-running when libexec/tools/cc already exists is a no-op (even if bundle is removed).
    rmSync(bundle, { recursive: true, force: true });
    await stagePythonBuildKit(bundle, toolchain);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
