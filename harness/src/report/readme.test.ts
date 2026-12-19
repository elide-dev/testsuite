import { test, expect } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { IndexEntry } from "./index";
import { renderReadmeCompatSummary, updateReadmeCompatSummary } from "./readme";

const SAMPLE_MATRIX = `# Python Package Compatibility Matrix

**1 / 2 passing (50.0%)** — 1 working · 1 failing

## Summary by Tier

| Tier | Working | Failing | Total | Pass Rate |
|---|---:|---:|---:|---:|
| Tier 1: Pure Python & Web | 1 | 1 | 2 | 50.0% |

## ✅ Working (1)

| Package | Tier | Source Build | Native Ext | Time |
|---|---|---:|---:|---:|
| \`requests\` | Tier 1: Pure Python & Web | no | 0 | 1.0s |

## ❌ Failing (1)

| Package | Tier | Stage | Time | Reason |
|---|---|---|---:|---|
| \`gunicorn\` | Tier 1: Pure Python & Web | \`import\` | 2.0s | No module named 'grp' |
`;

function mkEntry(overrides: Partial<IndexEntry> = {}): IndexEntry {
  return {
    workload: "python-packages",
    semver: "1.7.0+20261213.fba44fc",
    digest: "64ad0e826b57",
    pass: 1,
    total: 2,
    skip: 0,
    regressions: 0,
    newPasses: 0,
    finishedAt: "2026-12-19T23:09:46.694Z",
    reportDir: "1.7.0+20261213.fba44fc/64ad0e826b57/python-packages",
    ...overrides,
  };
}

test("renderReadmeCompatSummary omits python-packages matrix when not provided", () => {
  const out = renderReadmeCompatSummary({ runs: [mkEntry({ workload: "test262" })] });
  expect(out).toContain("| test262 |");
  expect(out).not.toContain("Python Package Compatibility Matrix");
});

test("updateReadmeCompatSummary embeds the latest python-packages matrix inline and is idempotent", async () => {
  const root = mkdtempSync(join(tmpdir(), "readme-py-matrix-"));
  const reportsDir = join(root, "reports");
  const olderDir = join(reportsDir, "1.6.0", "aaaaaaaaaaaa", "python-packages");
  const newerDir = join(reportsDir, "1.7.0+20261213.fba44fc", "64ad0e826b57", "python-packages");
  mkdirSync(olderDir, { recursive: true });
  mkdirSync(newerDir, { recursive: true });
  writeFileSync(join(olderDir, "packages-matrix.md"), "# Python Package Compatibility Matrix\n\nSTALE\n");
  writeFileSync(join(newerDir, "packages-matrix.md"), SAMPLE_MATRIX);

  const readmePath = join(root, "README.md");
  writeFileSync(readmePath, "# conformance testing\n\n## How it works\n\nDetails.\n");

  const index = {
    runs: [
      mkEntry({
        semver: "1.6.0",
        digest: "aaaaaaaaaaaa",
        finishedAt: "2026-12-01T00:00:00.000Z",
        reportDir: "1.6.0/aaaaaaaaaaaa/python-packages",
      }),
      mkEntry(),
    ],
  };

  await updateReadmeCompatSummary(readmePath, index, reportsDir);
  const first = readFileSync(readmePath, "utf8");

  expect(first).toContain("## Compatibility");
  expect(first).toContain("## Python Package Compatibility Matrix");
  expect(first).toContain(
    "_Elide `1.7.0+20261213.fba44fc` (`64ad0e826b57`) · [full report](reports/1.7.0+20261213.fba44fc/64ad0e826b57/python-packages/packages-matrix.md)_",
  );
  expect(first).toContain("### Summary by Tier");
  expect(first).toContain("### ✅ Working (1)");
  expect(first).toContain("### ❌ Failing (1)");
  expect(first).toContain("| `requests` |");
  expect(first).toContain("| `gunicorn` |");
  expect(first).not.toContain("STALE");
  expect(first.indexOf("<!-- compat-summary:end -->")).toBeLessThan(first.indexOf("## How it works"));

  // Re-running must be byte-for-byte idempotent.
  await updateReadmeCompatSummary(readmePath, index, reportsDir);
  const second = readFileSync(readmePath, "utf8");
  expect(second).toBe(first);
});
