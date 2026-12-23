// Most-used filler (topFiller in lib/metrics/filler-breakdown.ts). Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { fillerBreakdown, topFiller } from "@/lib/metrics/filler-breakdown";

const hits = (...words: string[]) => words.map((word, i) => ({ word, startMs: i * 1000 }));
const many = (word: string, n: number) => Array.from({ length: n }, () => word);

test("top filler: said when one word clearly leads, with the breakdown's percent", () => {
  const fillers = hits(...many("um", 7), "uh", "uh", "Hmm.");
  const top = topFiller(fillers)!;
  assert.deepEqual([top.word, top.count, top.total, top.percent], ["um", 7, 10, 70]);
  assert.equal(top.sentence, "\u201cUm\u201d made up 70% of your filler words.");
  assert.equal(fillerBreakdown(fillers, "2026-12-22T12:00:00Z", 60_000, null).rows[0].percent, top.percent);
});

test("top filler: one word only says so plainly", () => {
  assert.equal(topFiller(hits(...many("uh", 5)))!.sentence, "Every filler word was \u201cuh\u201d.");
});

test("top filler: hidden under 5 fillers", () => {
  assert.equal(topFiller(hits(...many("um", 4))), null);
  assert.equal(topFiller([]), null);
});

test("top filler: hidden when no word is clearly ahead", () => {
  assert.equal(topFiller(hits(...many("um", 3), "uh", "uh")), null);          // 60% but only 1.5x the next
  assert.equal(topFiller(hits(...many("um", 4), ...many("uh", 3), ...many("hmm", 3), "er")), null); // 36%
  assert.equal(topFiller(hits(...many("um", 5), ...many("uh", 3), "er", "er")), null); // 50% but under 2x
  assert.ok(topFiller(hits(...many("um", 6), ...many("uh", 3), "er")));          // 60% and 2x: shown
  assert.ok(topFiller(hits(...many("um", 3), "uh", "er")));                      // 60%, 3x: shown
});
