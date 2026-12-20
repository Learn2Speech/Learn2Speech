// Filler breakdown by word (lib/metrics/filler-breakdown.ts). Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { fillerBreakdown, normaliseFiller } from "@/lib/metrics/filler-breakdown";
import { FILLER_COUNTED_SINCE, FILLER_WORDS } from "@/lib/metrics/fillers";

const hits = (...words: string[]) => words.map((word, i) => ({ word, startMs: i * 1000 }));
const DEC = "2026-12-19T12:00:00Z", NOV = "2026-11-20T12:00:00Z";

test("filler list: every counted word has the day it started counting", () => {
  assert.deepEqual(Object.keys(FILLER_COUNTED_SINCE).sort(), [...FILLER_WORDS].sort());
});

test("breakdown: grouped by word, case and punctuation ignored, most used first", () => {
  assert.equal(normaliseFiller(" Um, "), "um");
  assert.equal(normaliseFiller("You  Know!"), "you know");
  const b = fillerBreakdown(hits("um", "Um,", "uh", "um", "UM", "hmm", "uh"), DEC, 60_000, null);
  assert.deepEqual(b.rows.map((r) => [r.word, r.count, r.percent]), [["um", 4, 57], ["uh", 2, 29], ["hmm", 1, 14]]);
  assert.equal(b.headline, "\u201cUm\u201d is 57% of your filler words.");
  assert.equal(b.totalBefore, null);
});

test("breakdown: under 5 fillers there are counts but no percentages", () => {
  const b = fillerBreakdown(hits("um", "uh"), DEC, 60_000, null);
  assert.deepEqual(b.rows.map((r) => r.percent), [null, null]);
  assert.equal(b.headline, "2 filler words: \u201cuh\u201d once, \u201cum\u201d once.");
  assert.equal(fillerBreakdown(hits("um", "um"), DEC, 60_000, null).headline, "Every filler word was \u201cum\u201d: twice.");
  assert.equal(fillerBreakdown([], DEC, 60_000, null).headline, "No filler words in this take.");
});

test("breakdown: change since the last take, including words you stopped saying", () => {
  const previous = { fillers: hits("um", "um", "um", "uh", "uh", "ah"), createdAt: NOV, durationMs: 60_000 };
  const b = fillerBreakdown(hits("um", "hmm"), DEC, 60_000, previous);
  assert.deepEqual(b.rows.map((r) => [r.word, r.count, r.before]), [["hmm", 1, 0], ["um", 1, 3], ["uh", 0, 2], ["ah", 0, 1]]);
  assert.equal(b.totalBefore, 6);
  assert.match(b.headline, /4 fewer than your last take\.$/);
  assert.equal(b.lengthsDiffer, false);
  assert.equal(fillerBreakdown(hits("um"), DEC, 200_000, previous).lengthsDiffer, true);
});

test("breakdown: a word added to the list later is never compared with takes from before it counted", () => {
  FILLER_COUNTED_SINCE["like"] = "2026-12-01"; // pretend "like" was added on Dec 1
  try {
    const previous = { fillers: hits("um"), createdAt: NOV, durationMs: 60_000 };
    const b = fillerBreakdown(hits("like", "like", "um"), DEC, 60_000, previous);
    assert.deepEqual(b.rows.map((r) => [r.word, r.before]), [["like", null], ["um", 1]]);
    assert.equal(b.totalBefore, 1);
    assert.equal(b.comparableTotal, 1);
    assert.match(b.headline, /same number as your last take/i);
  } finally {
    delete FILLER_COUNTED_SINCE["like"];
  }
});
