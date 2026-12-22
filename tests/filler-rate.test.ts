// Filler words a minute (lib/metrics/filler-rate.ts). Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { describeFillerRate, fillerRateText, fillerScore, fillersPerMinute, rateMs, speakingSpanMs } from "@/lib/metrics/filler-rate";
import { calculateMetrics } from "@/lib/metrics/calculateMetrics";
import { checkGoals, NO_GOALS } from "@/lib/goals/goals";
import { pickDrills } from "@/lib/drills/drills";

const word = (text: string, start: number, end = start + 300) => ({ text, start, end, confidence: 1 });

test("minutes are the speaking span: silence before the first word and after the last isn't counted", () => {
  const words = [word("so", 5_000), word("um", 20_000), word("done.", 64_700, 65_000)];
  assert.equal(speakingSpanMs(words), 60_000);
  assert.equal(speakingSpanMs([]), 0);
  const metrics = calculateMetrics({ text: "", words, durationMs: 72_000 });
  assert.equal(metrics.speakingMs, 60_000);
  assert.equal(rateMs(metrics, 72_000), 60_000);
  // older recordings without the span use their whole length; the span is never longer than the recording
  assert.equal(rateMs({}, 72_000), 72_000);
  assert.equal(rateMs({ speakingMs: 80_000 }, 72_000), 72_000);
});

test("one decimal, and no rate under 30 seconds", () => {
  assert.equal(fillersPerMinute(5, 120_000), 2.5);
  assert.equal(fillersPerMinute(1, 45_000), 1.3);
  assert.equal(fillersPerMinute(2, 20_000), null); // would read as 6 a minute
  assert.equal(fillerRateText(5, 120_000), "2.5 a minute");
  assert.equal(fillerRateText(3, 60_000), "3 a minute");
  assert.equal(fillerRateText(2, 20_000), "in 20 seconds");
});

test("bands: up to 2 few, up to 5 some, more is lots; a short take counts as 30 seconds", () => {
  assert.equal(describeFillerRate(2, 60_000).label, "Few fillers");
  assert.equal(describeFillerRate(3, 60_000).label, "Some fillers");
  assert.equal(describeFillerRate(5, 60_000).label, "Some fillers");
  assert.equal(describeFillerRate(6, 60_000).label, "Lots of fillers");
  // 2 fillers in 20 seconds: rated as 4 a minute, not 6
  assert.equal(fillerScore(2, 20_000), 4);
  assert.equal(describeFillerRate(2, 20_000).label, "Some fillers");
  assert.equal(describeFillerRate(1, 15_000).label, "Few fillers");
  assert.equal(describeFillerRate(0, 0).label, "Too short to rate");
});

test("goals and drills use the same rate", () => {
  const goals = { ...NO_GOALS, maxFillers: 2 };
  const m = (fillerCount: number, speakingMs?: number) => ({ wordsPerMinute: 140, fillerCount, fillers: [], pauses: [], speakingMs });
  // 3 fillers over 70 seconds of recording but 60 of speaking: 3.0 a minute, over the goal by 1
  assert.equal(checkGoals(m(3, 60_000), 70_000, goals).fillers?.detail, "Over by 1");
  assert.equal(checkGoals(m(1, 20_000), 20_000, goals).fillers?.detail, "Too short to judge");
  const words = Array.from({ length: 50 }, (_, i) => word(`w${i}`, i * 400));
  const [drill] = pickDrills({ words, durationMs: 20_000, mode: "practice",
    metrics: { ...m(5, 20_000), fillers: Array.from({ length: 5 }, (_, i) => ({ word: "um", startMs: i * 3000 })) } });
  assert.equal(drill.kind, "fillers");
  assert.match(drill.measured, /^You said 5 filler words in 20 seconds\. Aim for 2 or fewer a minute\.$/);
});
