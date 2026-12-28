// Best and roughest 10 seconds (lib/metrics/moments.ts). Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { findMoments, WINDOW_MS, type Moment } from "@/lib/metrics/moments";
import { calculateMetrics } from "@/lib/metrics/calculateMetrics";
import type { TranscriptWord } from "@/lib/transcription/types";

type Options = {
  ums?: number[];                  // word positions said as "um"
  pauses?: Record<number, number>; // silence after a word position, in ms
  stops?: number[];                // word positions that end a sentence
  unsure?: number[];               // word positions the transcriber was unsure of
  from?: number;                   // when the first word starts
};

// words 300 ms long with 100 ms between them, so word n starts near n * 0.4 seconds
function speech(n: number, { ums = [], pauses = {}, stops = [], unsure = [], from = 0 }: Options = {}): TranscriptWord[] {
  const words: TranscriptWord[] = [];
  let t = from;
  for (let i = 0; i < n; i++) {
    const text = ums.includes(i) ? "um" : stops.includes(i) ? "word." : "word";
    words.push({ text, start: t, end: t + 300, confidence: unsure.includes(i) ? 0.2 : 0.99 });
    t += 300 + (pauses[i] ?? 100);
  }
  return words;
}
const run = (words: TranscriptWord[], dramatic = false) =>
  findMoments(calculateMetrics({ text: "", words, durationMs: 0 }), words, dramatic);
const length = (words: TranscriptWord[], m: Moment) => words[m.last].end - words[m.first].start;

// no shared word, no overlap in time, and never cut inside a word
function checkWindows(words: TranscriptWord[], result: NonNullable<ReturnType<typeof run>>) {
  for (const m of [result.best, result.rough]) {
    if (!m) continue;
    assert.ok(m.first <= m.last);
    assert.ok(m.startMs <= words[m.first].start && m.startMs >= (words[m.first - 1]?.end ?? 0), "starts between words");
    assert.ok(m.endMs >= words[m.last].end && m.endMs <= (words[m.last + 1]?.start ?? Infinity), "ends between words");
    assert.equal(m.quote.length, m.last - m.first + 1);
  }
  const { best, rough } = result;
  if (best && rough) {
    assert.ok(best.last < rough.first || rough.last < best.first, "no shared word");
    assert.ok(best.endMs <= rough.startMs || rough.endMs <= best.startMs, "no overlap in time");
  }
}

test("under 30 seconds of speech, or no words: nothing", () => {
  assert.equal(run([]), null);
  assert.equal(run(speech(70)), null); // about 28 seconds
  assert.equal(run(speech(70, { from: 20_000 })), null); // silence before you start doesn't make it longer
  assert.ok(run(speech(80)));
});

test("no fillers: a best moment, and no rough one is invented", () => {
  const words = speech(150);
  const result = run(words)!;
  assert.equal(result.rough, null);
  assert.match(result.noRough!, /no filler words/);
  assert.equal(result.best!.first, 0);
  assert.ok(length(words, result.best!) <= WINDOW_MS && length(words, result.best!) >= 9_000);
  assert.equal(result.best!.why, "10 seconds with no filler words or long pauses.");
});

test("all fillers: no best moment, and the rough one is the earliest", () => {
  const words = speech(150, { ums: Array.from({ length: 150 }, (_, i) => i) });
  const result = run(words)!;
  assert.equal(result.best, null);
  assert.match(result.noBest!, /4 seconds/);
  assert.equal(result.rough!.first, 0);
  assert.match(result.rough!.why, /^\d+ filler words\.$/);
});

test("one um, or two short pauses, is never called rough", () => {
  const one = run(speech(150, { ums: [70] }))!;
  assert.equal(one.rough, null);
  assert.match(one.noRough!, /few and spread out/);
  assert.equal(run(speech(150, { pauses: { 40: 1500, 44: 1500 } }))!.rough, null);
  assert.equal(run(speech(150, { ums: [20, 100] }))!.rough, null); // two, but far apart
});

test("the rough moment has the most slips, and says what they were", () => {
  const words = speech(200, { ums: [20, 24, 120, 122, 125, 128], pauses: { 124: 3400 } });
  const result = run(words)!;
  assert.equal(result.rough!.why, "4 filler words and a 3-second pause.");
  assert.ok(result.rough!.first >= 110 && result.rough!.first <= 120, "opens shortly before the first slip");
  assert.equal(result.rough!.quote.filter((w) => w.filler).length, 4);
  assert.equal(result.rough!.quote.filter((w) => w.pause).length, 1);
  checkWindows(words, result);
});

test("a tie goes to the earlier window", () => {
  const result = run(speech(200, { ums: [30, 32, 150, 152] }))!;
  assert.ok(result.rough!.first < 30);
});

test("a pause at a sentence end only counts when it is over 3 seconds", () => {
  const short = speech(150, { stops: [40, 44, 48], pauses: { 40: 2000, 44: 2000, 48: 2000 } });
  assert.equal(run(short)!.rough, null);
  const long = speech(150, { stops: [40], pauses: { 40: 4000 } });
  assert.equal(run(long)!.rough!.why, "A 4-second pause.");
});

test("silence before the first word and after the last doesn't count; pauses right inside them do", () => {
  const words = speech(150, { from: 8_000 });
  assert.equal(findMoments(calculateMetrics({ text: "", words, durationMs: 90_000 }), words)!.rough, null);
  const start = speech(150, { pauses: { 0: 5000 } });
  const first = run(start)!;
  assert.equal(first.rough!.first, 0);
  assert.equal(first.rough!.why, "A 5-second pause.");
  checkWindows(start, first);
  const end = speech(150, { pauses: { 148: 5000 } });
  const last = run(end)!;
  assert.equal(last.rough!.last, 149);
  checkWindows(end, last);
});

test("a pause longer than the window is still played to the next word", () => {
  const words = speech(150, { pauses: { 60: 14_000 } });
  const result = run(words)!;
  assert.ok(result.rough!.first <= 60 && result.rough!.last >= 61);
  assert.equal(result.rough!.why, "A 14-second pause.");
  checkWindows(words, result);
});

test("poems and dramatic readings: pauses count against neither moment", () => {
  const words = speech(150, { pauses: { 10: 4000, 30: 4000, 50: 4000 } });
  assert.ok(run(words)!.rough);
  const poem = run(words, true)!;
  assert.equal(poem.rough, null);
  assert.equal(poem.noRough, "There's no rough moment to play: no filler words.");
  assert.equal(poem.best!.why.endsWith("with no filler words."), true);
});

test("unclear words pick between rough windows but never make one", () => {
  assert.equal(run(speech(150, { unsure: [40, 42, 44] }))!.rough, null);
  const words = speech(200, { ums: [30, 32, 150, 152], unsure: [154] });
  const result = run(words)!;
  assert.ok(result.rough!.first > 100, "the later window has an unclear word too");
  assert.equal(result.rough!.why, "2 filler words and 1 word the transcriber found unclear.");
});

test("the best moment starts at a sentence when it can, and avoids unclear words", () => {
  // one um at word 1, so the clean stretch starts mid-sentence at word 2; the next sentence starts at word 12
  assert.equal(run(speech(150, { ums: [1], stops: [11] }))!.best!.first, 12);
  const avoided = run(speech(150, { unsure: [3] }))!;
  assert.ok(avoided.best!.first > 3);
});

test("the best moment ends with a sentence when one finishes near 10 seconds", () => {
  assert.equal(run(speech(150, { stops: [21] }))!.best!.last, 21); // word 21 ends at 8.7 s
  assert.equal(run(speech(150, { stops: [10] }))!.best!.last, 24); // one at 4 s would make it too short
});

test("a clean stretch inside what would be the rough window: the rough one is trimmed, not overlapped", () => {
  // ums everywhere except a clean run from word 2 to word 17
  const ums = Array.from({ length: 150 }, (_, i) => i).filter((i) => i < 2 || i > 17);
  const words = speech(150, { ums });
  const result = run(words)!;
  assert.ok(result.best && result.rough);
  checkWindows(words, result);
});

test("a clean stretch between two slips of the rough window is still the best moment", () => {
  // the longest clean run is words 42 to 58, inside what would be the roughest window (ums at 40, 41 and 59)
  const words = speech(100, { ums: [16, 32, 40, 41, 59, 76, 92] });
  const result = run(words)!;
  assert.ok(result.best && result.best.first >= 42 && result.best.last <= 58);
  assert.ok(result.rough);
  checkWindows(words, result);
});

test("any take: windows never share a word, overlap or cut one", () => {
  let seed = 7;
  const random = (n: number) => { seed = (seed * 48271) % 2147483647; return seed % n; };
  for (let take = 0; take < 500; take++) {
    const n = 80 + random(150);
    const chance = 2 + random(30);
    const ums = Array.from({ length: n }, (_, i) => i).filter(() => random(chance) === 0);
    const pauses: Record<number, number> = {};
    for (let i = 0; i < n; i++) if (random(chance) === 0) pauses[i] = random(5) === 0 ? 3000 + random(12_000) : random(2500);
    const stops = Array.from({ length: n }, (_, i) => i).filter(() => random(9) === 0);
    const words = speech(n, { ums, pauses, stops, unsure: ums.length ? [random(n)] : [] });
    const result = run(words, take % 5 === 0);
    if (result) checkWindows(words, result);
  }
});
