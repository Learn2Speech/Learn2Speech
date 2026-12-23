// Unclear words (lib/metrics/unclear-words.ts). Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { eligible, unclearWords, MAX_WORDS } from "@/lib/metrics/unclear-words";
import type { TranscriptWord } from "@/lib/transcription/types";

// a clear take of `n` ordinary words, then some words set to a low confidence
function take(n: number, low: Record<number, [string, number]> = {}): TranscriptWord[] {
  return Array.from({ length: n }, (_, i) => {
    const [text, confidence] = low[i] ?? ["word", 0.97];
    return { text, start: i * 400, end: i * 400 + 300, confidence };
  });
}

test("unclear: lowest first, once per word with how often, capped", () => {
  const words = take(100, { 10: ["really,", 0.3], 20: ["important", 0.45], 30: ["really", 0.2], 40: ["because", 0.49] });
  const r = unclearWords(words)!;
  assert.equal(r.kind, "words");
  if (r.kind !== "words") return;
  assert.deepEqual(r.words.map((w) => [w.word, w.confidence, w.times, w.index]), [["really", 0.2, 2, 30], ["important", 0.45, 1, 20], ["because", 0.49, 1, 40]]);
  const many = take(100, Object.fromEntries(Array.from({ length: 9 }, (_, k) => [k * 10 + 1, [`thing${"s".repeat(k)}`, 0.1 + k * 0.01] as [string, number]])));
  const m = unclearWords(many)!;
  assert.equal(m.kind === "words" && m.words.length, MAX_WORDS);
});

test("unclear: skips names, numbers, fillers and short words, but not a capital that starts a sentence", () => {
  const words = take(40, { 4: ["Ronaldo", 0.1], 5: ["2026", 0.1], 6: ["um,", 0.1], 7: ["an", 0.1], 9: ["end.", 0.97], 10: ["Because", 0.3], 12: ["I've", 0.3] });
  assert.equal(eligible(words, 4), false);
  assert.equal(eligible(words, 10), true);
  const r = unclearWords(words)!;
  assert.deepEqual(r.kind === "words" && r.words.map((w) => w.word), ["Because", "I've"]);
});

test("unclear: a take that is unclear all over picks out no words", () => {
  const low = Object.fromEntries(Array.from({ length: 20 }, (_, k) => [k * 5, ["word", 0.3] as [string, number]]));
  const r = unclearWords(take(100, low))!;
  assert.equal(r.kind, "take");
});

test("unclear: nothing for a clear take, a short take, or words without confidence", () => {
  assert.equal(unclearWords(take(100)), null);
  assert.equal(unclearWords(take(20, { 3: ["word", 0.1] })), null);
  const noConf = take(40, { 3: ["word", Number.NaN] });
  assert.equal(unclearWords(noConf), null);
});
