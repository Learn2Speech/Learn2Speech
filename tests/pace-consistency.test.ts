// Pace consistency (lib/metrics/pace-consistency.ts). Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { paceConsistency, partCount, trimMs } from "@/lib/metrics/pace-consistency";
import type { TranscriptWord } from "@/lib/transcription/types";

// words at a steady pace for each [seconds, wpm] part; wpm 0 = silence for that long
function speak(parts: [number, number][], startMs = 0): TranscriptWord[] {
  const words: TranscriptWord[] = [];
  let t = startMs;
  for (const [seconds, wpm] of parts) {
    const end = t + seconds * 1000;
    if (wpm === 0) { t = end; continue; }
    const step = 60_000 / wpm;
    for (; t + step <= end + 1; t += step) words.push({ text: `w${words.length}`, start: Math.round(t), end: Math.round(t + step * 0.8), confidence: 1 });
  }
  return words;
}

test("parts: halves under 45 seconds, thirds to 2 minutes, then about 30 seconds each, at most 8", () => {
  assert.equal(partCount(30_000), 2);
  assert.equal(partCount(60_000), 3);
  assert.equal(partCount(150_000), 5);
  assert.equal(partCount(600_000), 8);
  assert.equal(trimMs(20_000), 3_000);
  assert.equal(trimMs(60_000), 6_000);
  assert.equal(trimMs(300_000), 10_000);
});

test("a steady take is steady; speeding up and slowing down are named, with the numbers", () => {
  const even = paceConsistency(speak([[90, 150]]), 90_000)!;
  assert.equal(even.rating.label, "Steady pace");
  assert.equal(even.direction, "steady");
  assert.match(even.headline, /^You held a steady pace: every part was (about|between) /);
  assert.ok(even.parts.every((p) => Math.abs(p.wpm! - 150) <= 3));

  const faster = paceConsistency(speak([[30, 135], [30, 190]]), 60_000)!;
  assert.equal(faster.direction, "sped-up");
  assert.equal(faster.headline, "You sped up: about 135 words a minute in the first half, about 190 in the second.");
  assert.equal(faster.rating.tone, "okay"); // a 55 gap on a ~160 average: a bit uneven, not the worst label

  const slower = paceConsistency(speak([[60, 200], [60, 120]]), 120_000)!;
  assert.equal(slower.direction, "slowed-down");
  assert.equal(slower.rating.label, "Uneven pace");

  // 142 seconds: 10 trimmed off each end, then four 30-second parts that go slow, fast, slow, fast
  const wobbly = paceConsistency(speak([[10, 170], [30, 130], [30, 200], [30, 130], [30, 200], [12, 170]]), 142_000)!;
  assert.equal(wobbly.parts.length, 4);
  assert.equal(wobbly.direction, "up-and-down");
});

test("only the middle is judged: a slow start and finish, silence at the edges and long pauses don't count", () => {
  // 3 seconds slow at each end of a 60-second take sits inside the trimmed 6 seconds
  const edges = paceConsistency(speak([[5, 90], [50, 150], [5, 90]]), 60_000)!;
  assert.equal(edges.rating.label, "Steady pace");
  // 8 seconds of silence before and after: the parts start at the first word, not at 0
  const quiet = paceConsistency(speak([[60, 150]], 8_000), 76_000)!;
  assert.ok(quiet.parts[0].startMs >= 8_000);
  assert.equal(quiet.rating.label, "Steady pace");
  // a 4-second pause in the middle third doesn't make it look slow
  const pause = paceConsistency(speak([[30, 150], [4, 0], [30, 150]]), 64_000)!;
  assert.equal(pause.rating.label, "Steady pace");
});

test("too short or too sparse to compare: no answer; dramatic readings aren't judged", () => {
  assert.equal(paceConsistency(speak([[12, 150]]), 12_000), null);
  assert.equal(paceConsistency(speak([[20, 30]]), 20_000), null); // under 8 words a part
  const dramatic = paceConsistency(speak([[30, 100], [30, 200]]), 60_000, "dramatic")!;
  assert.equal(dramatic.rating.tone, "good");
  assert.equal(dramatic.rating.label, "Varied pace");
  assert.match(dramatic.headline, /^Your pace changed, between 1\d\d and \d+ words a minute\. In a dramatic reading/);
});
