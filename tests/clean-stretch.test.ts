// Longest clean stretch (lib/metrics/clean-stretch.ts). Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { longestCleanStretch, spokenLength } from "@/lib/metrics/clean-stretch";
import { calculateMetrics } from "@/lib/metrics/calculateMetrics";
import type { TranscriptWord } from "@/lib/transcription/types";

// one word every 400 ms from `from` to `to` seconds; "um" at the given seconds
function speech(from: number, to: number, ums: number[] = []): TranscriptWord[] {
  const words: TranscriptWord[] = [];
  for (let t = from * 1000; t + 300 <= to * 1000; t += 400) {
    const um = ums.some((s) => Math.abs(s * 1000 - t) < 200);
    words.push({ text: um ? "um" : `w${words.length}`, start: t, end: t + 300, confidence: 1 });
  }
  return words;
}
const run = (words: TranscriptWord[]) => longestCleanStretch(calculateMetrics({ text: "", words, durationMs: 0 }), words);

test("spoken lengths", () => {
  assert.equal(spokenLength(47_000), "47 seconds");
  assert.equal(spokenLength(1_000), "1 second");
  assert.equal(spokenLength(60_000), "1 minute");
  assert.equal(spokenLength(125_000), "2 minutes 5 seconds");
});

test("the biggest gap between interruptions, counting the start and the end of the speech", () => {
  // fillers at 10 s and 20 s in a 60-second speech: the clean part after 20 s is the longest
  // words run every 400 ms, so the "um" at 20 s ends at 20.3 s and the last word ends at 59.9 s
  const after = run(speech(0, 60, [10, 20]))!;
  assert.equal(after.startMs, 20_300);
  assert.equal(after.endMs, 59_900);
  assert.equal(after.headline, "Your longest stretch with no filler or long pause was 40 seconds.");
  assert.match(after.detail, /^From 0:20 to 1:00, starting “w51 w52 w53 w54 w55 w56…”\.$/);
  // the first stretch can win too: a filler at 50 s
  const before = run(speech(0, 60, [50]))!;
  assert.equal(before.startMs, 0);
  assert.equal(before.endMs, 50_000);
});

test("a pause counts from its start to its end, not just its start", () => {
  // speech 0–20 s, 6 s of silence, speech 26–40 s: the first 20 seconds win, and the stretch stops where the pause starts
  const words = [...speech(0, 20), ...speech(26, 40)];
  const s = run(words)!;
  assert.equal(s.startMs, 0);
  assert.equal(s.endMs, 19_900); // the last word before the silence ends at 19.9 s
  assert.ok(s.noFillers);
  assert.match(s.detail, /No filler words at all; only long pauses broke it up\./);
});

test("no interruptions: the whole speech, with its own message; silence at the edges isn't counted", () => {
  const words = speech(4, 40); // 4 seconds of silence before the first word
  const s = run(words)!;
  assert.ok(s.whole);
  assert.equal(s.startMs, 4_000);
  assert.equal(s.ms, words.at(-1)!.end - 4_000);
  assert.match(s.headline, /^Clean all the way through: no filler words or long pauses in 36 seconds\.$/);
  assert.equal(run(speech(0, 3)), null); // under 5 seconds: nothing to say
  assert.equal(run([]), null);
});

test("quoted words drop their own full stop, so the sentence doesn't end in two", () => {
  const words = ["um", "This", "is", "my", "main", "point."].map((text, i) => ({ text, start: i * 1100, end: i * 1100 + 300, confidence: 1 }));
  assert.match(run(words)!.detail, /starting “This is my main point”\.$/);
});
