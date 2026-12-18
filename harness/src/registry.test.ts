import { test, expect } from "bun:test";
import { loadRegistry } from "./registry";

test("loads test262 workload from registry.toml", () => {
  const ws = loadRegistry(`${import.meta.dir}/../../registry.toml`);
  const t262 = ws.find((w) => w.id === "test262");
  expect(t262).toBeDefined();
  expect(t262!.kind).toBe("test");
  expect(t262!.adapter).toBe("test262");
  expect(t262!.path).toBe("suites/test262");
  expect(t262!.settings).toEqual({
    include: ["test/**/*.js"],
    caseTimeoutMs: 65000,
  });
});

test("preserves binding-required workload order from registry.toml", () => {
  const ws = loadRegistry(`${import.meta.dir}/../../registry.toml`);
  expect(ws.map((w) => w.id)).toEqual([
    "wpt-wintertc",
    "cpython-core",
    "javac-jtreg",
    "test262",
    "node-api",
    "jdk-jtreg",
    "python-packages",
  ]);
});

test("workloads default to the elide target; jdk-jtreg targets bali", () => {
  const ws = loadRegistry(`${import.meta.dir}/../../registry.toml`);
  expect(ws.find((w) => w.id === "test262")!.target).toBe("elide");
  const jdk = ws.find((w) => w.id === "jdk-jtreg")!;
  expect(jdk.target).toBe("bali");
  expect(jdk.adapter).toBe("jdk-jtreg");
  expect(jdk.settings.manifest).toBe("manifests/bali-jdk.json");
});

test("loads wpt-wintertc workload from registry.toml", () => {
  const ws = loadRegistry(`${import.meta.dir}/../../registry.toml`);
  const wpt = ws.find((w) => w.id === "wpt-wintertc");
  expect(wpt).toBeDefined();
  expect(wpt!.kind).toBe("test");
  expect(wpt!.adapter).toBe("wpt-wintertc");
  expect(wpt!.path).toBe("suites/wpt");
  expect(wpt!.settings.include).toEqual(["**/*"]);
  expect(wpt!.settings.manifest).toBe("manifests/wintertc-wpt-2025.toml");
});

test("loads cpython-core workload from registry.toml", () => {
  const ws = loadRegistry(`${import.meta.dir}/../../registry.toml`);
  const py = ws.find((w) => w.id === "cpython-core");
  expect(py).toBeDefined();
  expect(py!.kind).toBe("test");
  expect(py!.adapter).toBe("cpython-core");
  expect(py!.path).toBe("suites/cpython");
  expect(py!.settings.manifest).toBe("manifests/cpython-core.toml");
  expect(py!.settings.elideRunArgs).toEqual([
    "--sandbox",
    "--allow-read",
    "--allow-write",
    "--allow-threads",
    "--allow-run",
    "--allow-net=localhost,127.0.0.1,::1",
  ]);
});

test("loads javac-jtreg workload from registry.toml", () => {
  const ws = loadRegistry(`${import.meta.dir}/../../registry.toml`);
  const javac = ws.find((w) => w.id === "javac-jtreg");
  expect(javac).toBeDefined();
  expect(javac!.kind).toBe("test");
  expect(javac!.adapter).toBe("javac-jtreg");
  expect(javac!.path).toBe("suites/openjdk");
  expect(javac!.settings.manifest).toBe("manifests/javac-langtools.toml");
  expect(javac!.settings.timeoutMs).toBe(3600000);
  expect(javac!.settings.jtregCaseTimeoutSeconds).toBe(900);
  expect(javac!.settings.javaRunner).toBe("java");
});

test("loads node-api workload from registry.toml", () => {
  const ws = loadRegistry(`${import.meta.dir}/../../registry.toml`);
  const node = ws.find((w) => w.id === "node-api");
  expect(node).toBeDefined();
  expect(node!.kind).toBe("test");
  expect(node!.adapter).toBe("node-api");
  expect(node!.path).toBe("suites/node");
  expect(node!.settings.manifest).toBe("manifests/node-api.toml");
  expect(node!.settings.elideRunArgs).toEqual(["--sandbox", "--allow-read", "--allow-write"]);
});
