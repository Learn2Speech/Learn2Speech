// Practice drills (lib/drills/drills.ts). Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { pickDrills, paceSpread, quoteAt, stretches, type DrillInput } from "@/lib/drills/drills";
import type { TranscriptWord } from "@/lib/transcription/types";

// words spoken at a steady pace for each [seconds, wpm] part; a sentence ends every 8 words
function speak(parts: [number, number][]): TranscriptWord[] {
  const words: TranscriptWord[] = [];
  let t = 0;
  for (const [seconds, wpm] of parts) {
    const step = 60_000 / wpm, end = t + seconds * 1000;
    for (; t + step <= end; t += step) {
      const n = words.length;
      words.push({ text: n % 8 === 7 ? `word${n}.` : `word${n}`, start: Math.round(t), end: Math.round(t + step * 0.8), confidence: 1 });
    }
  }
  return words;
}
function input(over: Partial<DrillInput> & { wpm?: number; fillers?: number; pauses?: number } = {}): DrillInput {
  const words = over.words ?? speak([[60, 140]]);
  const durationMs = over.durationMs ?? 60_000;
  return {
    words, durationMs, mode: over.mode ?? "practice", pace: over.pace, speechType: over.speechType, sections: over.sections,
    metrics: {
      wordsPerMinute: over.wpm ?? 140,
      fillerCount: over.fillers ?? 0,
      fillers: Array.from({ length: over.fillers ?? 0 }, (_, i) => ({ word: "um", startMs: 30_000 + i * 1000 })),
      pauses: Array.from({ length: over.pauses ?? 0 }, (_, i) => ({ startMs: 5000 + i * 6000, durationMs: 1500 })),
    },
  };
}

test("a good take gets no drill; a short take gets none either", () => {
  assert.deepEqual(pickDrills(input()), []);
  assert.deepEqual(pickDrills(input({ wpm: 200, durationMs: 14_000 })), []);
  assert.deepEqual(pickDrills(input({ wpm: 0 })), []);
});

test("rules fire only where the results cards say it's off, with this take's numbers", () => {
  assert.deepEqual(pickDrills(input({ wpm: 160 })), []);         // top of the range is still "Good pace"
  assert.deepEqual(pickDrills(input({ fillers: 2 })), []);       // 2 a minute is still "Few fillers"
  const [fast] = pickDrills(input({ wpm: 188 }));
  assert.equal(fast.kind, "fast");
  assert.equal(fast.measured, "You averaged 188 words a minute. Aim for about 140.");
  const [slow] = pickDrills(input({ wpm: 95 }));
  assert.equal(slow.kind, "slow");
  const [fillers] = pickDrills(input({ fillers: 6 }));
  assert.match(fillers.measured, /6 filler words, about 6 a minute/);
  // a typed topic's own pace target is used, the same one as the pace card
  assert.equal(pickDrills(input({ wpm: 170, pace: { low: 140, high: 180 } })).length, 0);
});

test("priority: the biggest gap first, at most two, never two pace drills", () => {
  // fillers 8/min (gap 2) beats a bit fast (gap 0.4); the second needs a gap of 0.5 or more
  assert.deepEqual(pickDrills(input({ wpm: 168, fillers: 8 })).map((d) => d.kind), ["fillers"]);
  // too fast (gap 2) first, then fillers (gap 1)
  assert.deepEqual(pickDrills(input({ wpm: 200, fillers: 5, pauses: 9 })).map((d) => d.kind), ["fast", "pauses"]);
  // uneven pace and too fast: only one pace drill
  const words = speak([[20, 150], [20, 260], [20, 150], [20, 260]]);
  const kinds = pickDrills(input({ words, durationMs: 80_000, wpm: 200 })).map((d) => d.kind);
  assert.equal(kinds.filter((k) => k === "fast" || k === "uneven" || k === "slow").length, 1);
});

test("uneven pace is measured per 20-second stretch, leaving out long silences", () => {
  const even = stretches(speak([[60, 150]]));
  assert.equal(even.length, 3);
  assert.ok(paceSpread(even)! < 0.05);
  const uneven = stretches(speak([[20, 120], [20, 200], [20, 120]]));
  assert.ok(paceSpread(uneven)! > 0.2);
  assert.equal(paceSpread(stretches(speak([[40, 150]]))), null); // only 2 stretches: not enough to judge
  const [drill] = pickDrills(input({ words: speak([[20, 110], [20, 220], [20, 110]]), wpm: 140 }));
  assert.equal(drill.kind, "uneven");
  assert.match(drill.measured, /from 11\d words a minute \(around 0:[04]0\) to 2\d\d \(around 0:20\)/);
});

test("each mode gets its own drill; poems skip pause and uneven drills", () => {
  const impromptu = pickDrills(input({ wpm: 190, mode: "impromptu" }))[0];
  assert.match(impromptu.exercise, /^Draw a new topic/);
  const sections = [
    { label: "Good morning everyone, today", words: 40, coverage: 100, wpm: 150 },
    { label: "My second point is that", words: 40, coverage: 100, wpm: 215 },
  ];
  const script = pickDrills(input({ wpm: 190, mode: "script", sections }))[0];
  assert.equal(script.exercise, "Re-read the part starting “My second point is that…” for 30 seconds at a steady pace. Pause for one beat at every period.");
  assert.deepEqual(pickDrills(input({ pauses: 12, speechType: "dramatic" })), []);
  assert.equal(pickDrills(input({ pauses: 12 }))[0].kind, "pauses");
});

test("quotes start at the beginning of the sentence", () => {
  const words = "So that was it. Then the main reason we left early was rain".split(" ")
    .map((text, i) => ({ text, start: i * 400, end: i * 400 + 300, confidence: 1 }));
  assert.equal(quoteAt(words, 8 * 400), "Then the main reason we left…"); // "we" is in the 2nd sentence
  assert.equal(quoteAt(words, 0), "So that was it.");
});
