import picomatch from "picomatch";
import type { Expectations, ExpectationEntry, ExpectedStatus } from "./load";
import type { TestResult } from "../results/schema";

export interface Comparison {
  regressions: TestResult[]; // expected pass, actual fail/error
  newPasses: TestResult[]; // expected fail, actual pass
  observed: TestResult[]; // non-skipped tests seen during the run
  // `total` covers every in-scope test; `excluded` ones (out of scope for this runtime) are in no rate.
  counts: { pass: number; fail: number; skip: number; error: number; total: number; excluded: number };
  // Out-of-scope tests by `[exclude*]` reason (e.g. "unsupported: CORS preflight (...)").
  excludedByReason: Record<string, number>;
  // Skipped tests by `[skip]` reason, or the suite's own skip message (first line).
  skippedByReason: Record<string, number>;
}

// Normalize result ids to the path segment used by expectation globs.
export function filePathOf(id: string): string {
  id = String(id ?? "");
  const wptSep = id.indexOf(" :: ");
  if (wptSep >= 0) return id.slice(0, wptSep);
  return id.replace(/ (default|strict mode)$/, "");
}

export function expectationKeysOf(result: Pick<TestResult, "id" | "meta">): string[] {
  const keys = [filePathOf(result.id)].filter(Boolean);
  const upstreamPath = String(result.meta?.upstreamPath ?? "").trim();
  if (upstreamPath && !keys.includes(upstreamPath)) keys.push(upstreamPath);
  return keys;
}

interface CompiledEntry extends ExpectationEntry {
  isMatch: (p: string) => boolean;
}

function compile(exp: Expectations): CompiledEntry[] {
  return exp.entries
    .map((e) => ({ ...e, isMatch: picomatch(e.glob) }))
    // most specific (longest glob string) first
    .sort((a, b) => b.glob.length - a.glob.length);
}

function entryFor(entries: CompiledEntry[], keys: string[]): CompiledEntry | undefined {
  return entries.find((e) => keys.some((key) => e.isMatch(key)));
}

function expectedForEntries(entries: CompiledEntry[], keys: string[]): ExpectedStatus {
  return entryFor(entries, keys)?.expected ?? "pass";
}

/** A suite-reported skip's reason: the first line of its message, bounded. */
export function skipMessageOf(r: Pick<TestResult, "message">): string {
  const line = String(r.message ?? "").split("\n").map((l) => l.trim()).find(Boolean);
  return line ? line.slice(0, 200) : "skipped by the suite (no message)";
}

function tally(counts: Record<string, number>, key: string): void {
  counts[key] = (counts[key] ?? 0) + 1;
}

export function expectedFor(exp: Expectations, filePathOrKeys: string | string[]): ExpectedStatus {
  const keys = Array.isArray(filePathOrKeys) ? filePathOrKeys : [filePathOrKeys];
  return expectedForEntries(compile(exp), keys);
}

export type ScoredCounts = { pass: number; fail: number; error: number; skip?: number; total?: number };

/** Number of non-skipped tests (pass + fail + error). */
export function scoredTotal(counts: ScoredCounts): number {
  return counts.pass + counts.fail + counts.error;
}

/** Number of tests in the selection, including skipped/suppressed ones. */
export function selectionTotal(counts: ScoredCounts): number {
  return counts.total ?? scoredTotal(counts) + (counts.skip ?? 0);
}

/**
 * Overall pass rate, in 0..1: passes over EVERY test in the selection. Skipped
 * and expectation-suppressed tests stay in the denominator, so muting an area
 * never makes the number look better. Returns 0 when the selection is empty.
 */
export function overallPassRate(counts: ScoredCounts): number {
  const denom = selectionTotal(counts);
  return denom ? counts.pass / denom : 0;
}

/**
 * Pass rate against the checked-in expectations, in 0..1: the share of tests
 * whose outcome is at least as good as the baseline says. Suppressed tests are
 * expected skips, baselined failures are expected fails, and new passes beat
 * expectations, so only regressions count against it. 100% means the run is
 * on (or above) the floor; the gap is exactly what still needs a ratchet.
 */
export function expectationPassRate(counts: ScoredCounts, regressions: number): number {
  const denom = selectionTotal(counts);
  return denom ? Math.max(0, denom - regressions) / denom : 0;
}

export interface PassRates {
  overall: number; // 0..1, passes over all tests incl. skipped/suppressed
  expected: number; // 0..1, non-regressions over all tests
}

export function passRatesOf(counts: ScoredCounts, regressions: number): PassRates {
  return { overall: overallPassRate(counts), expected: expectationPassRate(counts, regressions) };
}

/** Why `r` is out of scope (never counted), or undefined when it is in scope. */
export function exclusionOf(r: TestResult, exp: Expectations, entries = compile(exp)): string | undefined {
  const byId = exp.excludedIds?.find((x) => x.pattern.test(r.id));
  if (byId) return byId.reason;
  const keys = expectationKeysOf(r);
  const entry = entries.find((e) => keys.some((key) => e.isMatch(key)));
  if (entry?.expected === "exclude") return entry.reason;
  if (r.status !== "skip") return undefined;
  const message = String(r.message ?? "");
  return exp.excludedSkips?.find((x) => x.pattern.test(message))?.reason;
}

export function compare(results: TestResult[], exp: Expectations): Comparison {
  const entries = compile(exp);
  const c: Comparison = {
    regressions: [],
    newPasses: [],
    observed: [],
    counts: { pass: 0, fail: 0, skip: 0, error: 0, total: 0, excluded: 0 },
    excludedByReason: {},
    skippedByReason: {},
  };
  for (const r of results) {
    const excludedFor = exclusionOf(r, exp, entries);
    if (excludedFor !== undefined) {
      c.counts.excluded++;
      tally(c.excludedByReason, excludedFor);
      continue;
    }
    c.counts.total++;
    const entry = entryFor(entries, expectationKeysOf(r));
    const globExpected = entry?.expected ?? "pass";
    // A `[skip]` glob's reason wins over the message of a driver that applied it.
    const skipReason = globExpected === "skip" || globExpected === "exclude" ? entry?.reason || entry?.glob : undefined;
    if (r.status === "skip") {
      c.counts.skip++;
      tally(c.skippedByReason, skipReason ?? skipMessageOf(r));
      continue;
    }
    if (skipReason !== undefined) {
      c.counts.skip++;
      tally(c.skippedByReason, skipReason);
      continue;
    }
    c.observed.push(r);
    const expected: ExpectedStatus =
      globExpected === "fail" || exp.ratchet.has(r.id) ? "fail" : "pass";
    if (r.status === "pass") {
      c.counts.pass++;
      if (expected === "fail") c.newPasses.push(r);
    } else {
      // fail or error
      if (r.status === "error") c.counts.error++;
      else c.counts.fail++;
      if (expected !== "fail") c.regressions.push(r);
    }
  }
  return c;
}
