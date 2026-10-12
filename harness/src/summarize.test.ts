import { test, expect } from "bun:test";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { summarize } from "./cli";
import { writeResults } from "./results/store";
import type { RunMeta } from "./results/schema";

const meta = { workload: "demo", kind: "test" } as unknown as RunMeta;

async function fixture(counts: Record<string, number>) {
  const root = mkdtempSync(join(tmpdir(), "summarize-"));
  const expDir = join(root, "expectations");
  const dir = join(root, "run");
  mkdirSync(expDir);
  mkdirSync(dir);
  writeFileSync(join(expDir, "demo.toml"), `[skip]\n"a/**" = "not here"\n[exclude]\n"b/**" = "out of scope: b"\n`);
  await writeResults(dir, meta, [
    { kind: "test", id: "a/1.js", status: "fail" },
    { kind: "test", id: "b/1.js", status: "pass" },
    { kind: "test", id: "c/1.js", status: "pass" },
  ]);
  writeFileSync(join(dir, "summary.json"), JSON.stringify({ meta, counts, regressions: [], newPasses: [] }));
  return { dir, expDir };
}

test("summarize adds the reason maps without touching counts", async () => {
  const counts = { pass: 1, fail: 0, skip: 1, error: 0, total: 2, excluded: 1 };
  const { dir, expDir } = await fixture(counts);
  expect(await summarize([dir], expDir)).toBe(0);
  const out = JSON.parse(await Bun.file(join(dir, "summary.json")).text());
  expect(out.counts).toEqual(counts);
  expect(out.excludedByReason).toEqual({ "out of scope: b": 1 });
  expect(out.skippedByReason).toEqual({ "not here": 1 });
  expect(Object.keys(out)).toEqual(["meta", "counts", "excludedByReason", "skippedByReason", "regressions", "newPasses"]);
});

test("summarize refuses a run whose counts drifted", async () => {
  const { dir, expDir } = await fixture({ pass: 2, fail: 0, skip: 0, error: 0, total: 2, excluded: 1 });
  const before = await Bun.file(join(dir, "summary.json")).text();
  expect(await summarize([dir], expDir)).toBe(1);
  expect(await Bun.file(join(dir, "summary.json")).text()).toBe(before);
});
