import { test, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseExpectations } from "./load";
import { compare, expectationPassRate, overallPassRate, scoredTotal } from "./compare";
import type { TestResult } from "../results/schema";

test("scoredTotal excludes skipped tests; overallPassRate keeps them in the denominator", () => {
  const counts = { pass: 90, fail: 5, error: 5, skip: 100, total: 200 };
  expect(scoredTotal(counts)).toBe(100); // skip excluded
  expect(overallPassRate(counts)).toBeCloseTo(0.45, 5); // 90/200: muting never flatters the headline
});

test("expectationPassRate only counts regressions against the run", () => {
  const counts = { pass: 90, fail: 5, error: 5, skip: 100, total: 200 };
  expect(expectationPassRate(counts, 0)).toBe(1); // every fail is baselined, every skip is expected
  expect(expectationPassRate(counts, 4)).toBeCloseTo(196 / 200, 5);
  expect(expectationPassRate(counts, 500)).toBe(0); // clamped
});

test("rates are 0 when the selection is empty", () => {
  expect(overallPassRate({ pass: 0, fail: 0, error: 0, skip: 0, total: 0 })).toBe(0);
  expect(expectationPassRate({ pass: 0, fail: 0, error: 0, skip: 0, total: 0 }, 0)).toBe(0);
  // Older summaries lack `total`; fall back to scored + skip.
  expect(overallPassRate({ pass: 1, fail: 0, error: 0, skip: 1 })).toBeCloseTo(0.5, 5);
});

const toml = `
[skip]
"intl402/**" = "Intl unsupported"
[fail]
"language/expressions/tail/**" = "no PTC"
`;
const exp = parseExpectations(toml);

const mk = (id: string, status: TestResult["status"], meta?: TestResult["meta"]): TestResult => ({
  kind: "test",
  id,
  status,
  meta,
});

test("regression: expected pass, actual fail", () => {
  const c = compare([mk("language/foo.js default", "fail")], exp);
  expect(c.regressions.map((r) => r.id)).toEqual(["language/foo.js default"]);
  expect(c.counts.fail).toBe(1);
});

test("expected fail that fails is not a regression", () => {
  const c = compare([mk("language/expressions/tail/a.js default", "fail")], exp);
  expect(c.regressions).toHaveLength(0);
  expect(c.counts.fail).toBe(1);
});

test("new pass: expected fail, actual pass", () => {
  const c = compare([mk("language/expressions/tail/a.js default", "pass")], exp);
  expect(c.newPasses.map((r) => r.id)).toEqual(["language/expressions/tail/a.js default"]);
  expect(c.counts.pass).toBe(1);
});

test("skip glob overrides status to skip", () => {
  const c = compare([mk("intl402/x.js default", "fail")], exp);
  expect(c.regressions).toHaveLength(0);
  expect(c.counts.skip).toBe(1);
});

test("actual skip results are counted as skip and never regressions", () => {
  const c = compare([mk("language/foo.js default", "skip")], exp);
  expect(c.regressions).toHaveLength(0);
  expect(c.counts.skip).toBe(1);
  expect(c.counts.fail).toBe(0);
  expect(c.counts.pass).toBe(0);
});

test("malformed result ids do not crash expectation matching", () => {
  const malformed = { kind: "test" as const, status: "pass" as const } as TestResult;
  const c = compare([malformed], exp);
  expect(c.counts.pass).toBe(1);
});

test("most specific glob wins", () => {
  const exp2 = parseExpectations(`
[skip]
"built-ins/**" = "broad"
[fail]
"built-ins/Array/specific.js" = "narrow"
`);
  // narrow ([fail]) is the longer glob and must win over broad ([skip]).
  // A passing result then classifies as a new pass, NOT a skip.
  const c = compare([mk("built-ins/Array/specific.js default", "pass")], exp2);
  expect(c.newPasses).toHaveLength(1);
  expect(c.counts.skip).toBe(0);
});

test("WPT expectation globs match result ids without subtest suffixes", () => {
  const exp2 = parseExpectations(`
[fail]
"url/**" = "tracked"
`);
  const c = compare([mk("url/urlsearchparams.any.js :: URLSearchParams constructor", "fail")], exp2);
  expect(c.regressions).toHaveLength(0);
  expect(c.counts.fail).toBe(1);
});

test("CPython module-level fail expectations match upstreamPath metadata", () => {
  const exp2 = parseExpectations(`
[fail]
"test_re" = "module failure tracked"
`);
  const c = compare(
    [mk("test_re.ReTests.test_basic_re_sub", "fail", { upstreamPath: "test_re" })],
    exp2,
  );
  expect(c.regressions).toHaveLength(0);
  expect(c.counts.fail).toBe(1);
});

test("CPython module-level skip expectations match upstreamPath metadata", () => {
  const exp2 = parseExpectations(`
[skip]
"test_re" = "module skipped"
`);
  const c = compare(
    [mk("test_re.ReTests.test_basic_re_sub", "fail", { upstreamPath: "test_re" })],
    exp2,
  );
  expect(c.regressions).toHaveLength(0);
  expect(c.counts.skip).toBe(1);
});

test("wpt-wintertc baseline skips unreachable transports and excludes browser-only tests", () => {
  const wpt = parseExpectations(
    readFileSync(join(import.meta.dir, "../../../expectations/wpt-wintertc.toml"), "utf8"),
  );
  const mkWpt = (path: string, status: TestResult["status"], subtest = "t"): TestResult =>
    mk(`${path} :: ${subtest}`, status, {
      suite: "wpt-wintertc",
      upstreamPath: path,
      runner: "wpt",
      subtest,
    });
  const c = compare(
    [
      mkWpt("url/toascii.window.js", "fail", "x (using <a>)"), // DOM-only subtest -> excluded
      mkWpt("url/toascii.window.js", "pass", "x (using URL)"), // portable subtest of a mixed file -> scored
      mkWpt("fetch/api/cors/cors-basic.https.any.js", "fail"), // no TLS -> skip
      mkWpt("fetch/api/redirect/redirect-upload.h2.any.js", "fail"), // no HTTP/2 -> skip
      mkWpt("fetch/fetch-later/basic.any.js", "fail"), // browser-only -> excluded
      mkWpt("url/urlsearchparams-constructor.any.js", "pass"),
      // encodeInto is deliberately NOT skipped: its valid-destination branch passes, so it stays scored.
      mkWpt("encoding/encodeInto.any.js", "fail"),
    ],
    wpt,
  );
  expect(c.counts.excluded).toBe(2); // the DOM subtest and fetchLater count nowhere
  expect(c.counts.skip).toBe(2); // .https + .h2 stay in the denominator as skips
  expect(c.counts.pass).toBe(2);
  expect(c.counts.fail).toBe(1); // encodeInto stays a scored failure
  expect(c.counts.total).toBe(5);
});

test("excluded tests leave every count and rate; excluded skips match only real skips", () => {
  const exp = parseExpectations(`
[exclude]
"internal/*.js" = "out of scope"

[exclude-skipped]
"specific to cpython" = "CPython implementation detail"

[exclude-ids]
'^mixed\\.js :: .*\\(using <a>\\)$' = "DOM-only subtest"
`);
  const t = (id: string, status: TestResult["status"], message?: string): TestResult => ({
    kind: "test",
    id,
    status,
    message,
  });
  const c = compare(
    [
      t("a.js", "pass"),
      t("internal/b.js", "fail"),
      t("c.py", "skip", "implementation detail specific to CPython"),
      t("d.py", "skip", "don't have recvmsg"),
      t("e.py", "fail", "implementation detail specific to CPython"),
      t("mixed.js :: x (using <a>)", "fail"),
      t("mixed.js :: x (using URL)", "pass"),
    ],
    exp,
  );
  expect(c.counts).toEqual({ pass: 2, fail: 1, skip: 1, error: 0, total: 4, excluded: 3 });
  expect(overallPassRate(c.counts)).toBeCloseTo(2 / 4);
  expect(c.regressions.map((r) => r.id)).toEqual(["e.py"]);
});

test("skipped tests are tallied by [skip] reason or the suite's own message", () => {
  const c = compare(
    [
      mk("intl402/a.js default", "pass"),
      mk("intl402/b.js default", "fail"),
      { ...mk("language/x.js default", "skip"), message: "needs fork\n  at line 2" },
      { ...mk("language/y.js default", "skip"), message: "needs fork" },
      mk("language/z.js default", "skip"),
      { ...mk("intl402/c.js default", "skip"), message: "driver-level skip" },
    ],
    exp,
  );
  expect(c.counts.skip).toBe(6);
  expect(c.skippedByReason).toEqual({
    "Intl unsupported": 3,
    "needs fork": 2,
    "skipped by the suite (no message)": 1,
  });
});
