// Shareable result card (lib/share-card/card.ts). Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { cardContent, cardFileName } from "@/lib/share-card/card";
import type { SpeechMetrics } from "@/lib/metrics/types";

const take = (wpm: number, fillers: number, pauses: number): SpeechMetrics => ({
  wordsPerMinute: wpm, fillerCount: fillers,
  fillers: Array.from({ length: fillers }, (_, i) => ({ word: "um", startMs: i * 1000 })),
  pauses: Array.from({ length: pauses }, (_, i) => ({ startMs: i * 1000, durationMs: 1500 })),
});
const MIN = 60_000;

test("a weak take gets no shaming labels, just its numbers and an encouraging line", () => {
  const card = cardContent(take(210, 12, 12), MIN);
  assert.deepEqual(card.stats.map((s) => s.value), ["210", "12", "12"]);
  assert.deepEqual(card.stats.map((s) => s.note), [null, null, null]);
  assert.match(card.headline, /^Another practice run done/);
  assert.equal(card.length, "1:00");
});

test("what went well leads; all three good says so", () => {
  assert.equal(cardContent(take(140, 1, 2), MIN).headline, "Pace, filler words and pauses all on target");
  assert.deepEqual(cardContent(take(140, 1, 2), MIN).stats.map((s) => s.note), ["Good pace", "Few fillers", "Steady flow"]);
  assert.equal(cardContent(take(200, 0, 9), MIN).headline, "Not a single filler word");
  assert.equal(cardContent(take(140, 9, 9), MIN).headline, "A good, steady pace");
  assert.equal(cardContent(take(1, 1, 1), MIN).stats[1].unit, "filler word");
});

test("an improvement on the last take comes first, per minute", () => {
  const before = { metrics: take(200, 10, 3), durationMs: MIN };
  assert.equal(cardContent(take(200, 6, 3), MIN, undefined, before).headline, "Fewer filler words than last time");
  assert.equal(cardContent(take(170, 6, 3), MIN, undefined, before).headline, "Better than last time on filler words and pace");
  // the same 10 fillers over twice the time is half the rate: better
  assert.equal(cardContent(take(200, 10, 6), 2 * MIN, undefined, before).headline, "Fewer filler words than last time");
});

test("file names keep only safe characters and leave the name out unless chosen", () => {
  assert.equal(cardFileName(null), "learn2speech-result.png");
  assert.equal(cardFileName("My Debate: Round #2.m4a"), "my-debate-round-2-result.png");
});
