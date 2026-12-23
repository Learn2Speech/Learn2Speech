// Pause quality (lib/metrics/pause-quality.ts). Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { kindAfter, pauseQuality } from "@/lib/metrics/pause-quality";
import { findPauses } from "@/lib/metrics/pauses";
import type { TranscriptWord } from "@/lib/transcription/types";

// words 400 ms apart; a 2 s gap after any word given as [text, gapMs]
function take(...items: (string | [string, number])[]): TranscriptWord[] {
  let t = 0;
  return items.map((item) => {
    const [text, gap] = typeof item === "string" ? [item, 0] : item;
    const w = { text, start: t, end: t + 300, confidence: 0.9 };
    t += 400 + gap;
    return w;
  });
}

test("pause kind: read from the word before it", () => {
  assert.equal(kindAfter("point."), "sentence");
  assert.equal(kindAfter("really?"), "sentence");
  assert.equal(kindAfter("said.\u201d"), "sentence");
  assert.equal(kindAfter("first,"), "clause");
  assert.equal(kindAfter("the"), "mid");
  assert.equal(kindAfter("Um."), "mid");   // a filler then a silence is hesitation, whatever the punctuation
  assert.equal(kindAfter("uh,"), "mid");
});

test("pause quality: counts each kind and keeps the pause count as it was", () => {
  const words = take("Today", "I", ["start.", 2000], "First,", ["the", 1500], "reason", ["is", 1600], "cost.", "Second,", ["we", 1200],
    "win", ["now.", 4000], "Thanks", ["for,", 1800], "listening.");
  const pauses = findPauses(words);
  const q = pauseQuality(pauses, words)!;
  assert.equal(q.total, pauses.length);
  assert.deepEqual([q.sentence, q.clause, q.mid, q.longAtEnd], [2, 1, 3, 1]);
  assert.deepEqual(q.kinds, ["sentence", "mid", "mid", "mid", "sentence", "clause"]);
  assert.equal(q.summary, "6 pauses: 2 at sentence ends, 1 after a comma, 3 mid-sentence.");
  assert.match(q.detail, /usually helps, but one was over 3 seconds/);
  assert.match(q.detail, /Mid-sentence pauses can sound like hesitation\./);
  assert.match(q.detail, /can get wrong\.$/);
  assert.doesNotMatch(q.summary + q.detail, /good pause|all .* good/i);
});

test("pause quality: one kind only, filler hesitation, dramatic wording", () => {
  const ends = take("We", ["won.", 1500], "They", ["lost.", 1500], "Done.");
  assert.equal(pauseQuality(findPauses(ends), ends)!.summary, "All 2 pauses were at sentence ends.");
  assert.match(pauseQuality(findPauses(ends), ends)!.detail, /as long as it isn't too long/);
  const um = take("So", ["um.", 1500], "the", "plan", "works.");
  const q = pauseQuality(findPauses(um), um)!;
  assert.equal(q.summary, "Your pause was mid-sentence.");
  assert.match(q.detail, /especially one right after a filler word/);
  const dramatic = take("And", ["then", 1500], "silence.");
  assert.match(pauseQuality(findPauses(dramatic), dramatic, true)!.detail, /dramatic reading a mid-sentence pause can be on purpose/);
});

test("pause quality: nothing said with no pauses or no punctuation at all", () => {
  const plain = take("so", "we", "went", "out", "and", "then", "we", "came", "back", "home", "and", "had", "food", "then",
    ["we", 2000], "slept", "and", "woke", "up", "late", "again");
  assert.equal(pauseQuality(findPauses(plain), plain), null);
  const none = take("Hi.", "There.");
  assert.equal(pauseQuality(findPauses(none), none), null);
});
