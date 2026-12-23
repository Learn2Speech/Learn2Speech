// Pause quality (M5): where each long pause fell, read from the punctuation of the word just before it.
// Shown beside the pause count, never instead of it: the count, its dial and its rating stay exactly as they
// were, so History and Progress compare like with like. Worked out from the saved transcript each time, so it
// needs no new data and old recordings get it too.
//
// Care points:
// - The punctuation is the transcriber's guess (AssemblyAI adds it), and it's often wrong in casual or accented
//   speech. So the wording always says "looks like" territory: "at sentence ends", never "good pauses", and the
//   help popup and report say where the split comes from.
// - Kinds, from the word before the pause (closing quotes and brackets ignored, so `point.”` counts as a period):
//     sentence  . ? ! or …   the end of a sentence, where a pause usually helps
//     clause    , ; : or a dash   ambiguous, so it's its own mild group, neither good nor bad
//     mid       anything else   the middle of a sentence, where a pause often sounds like hesitation
//   A pause right after a filler word ("um." with a long gap) is a hesitation whatever the punctuation, so it is
//   always "mid".
// - Not every sentence-end pause is good: one over LONG_END_MS can feel like losing your place unless it was on
//   purpose, so it is counted and named separately.
// - In a dramatic reading a mid-sentence pause can be deliberate, so the wording softens.
// - No punctuation anywhere in a transcript of MIN_WORDS words or more means the transcriber gave none, and every
//   pause would wrongly read "mid": then nothing is said.
import type { TranscriptWord } from "@/lib/transcription/types";
import type { Pause } from "@/lib/metrics/types";
import { FILLER_WORDS } from "@/lib/metrics/fillers";

export const LONG_END_MS = 3000;
export const MIN_WORDS = 20;

export type PauseKind = "sentence" | "clause" | "mid";

export type PauseQuality = {
  total: number;
  sentence: number;
  clause: number;
  mid: number;
  longAtEnd: number;   // sentence-end pauses over LONG_END_MS
  afterFiller: number; // mid-sentence pauses that came straight after a filler word
  kinds: PauseKind[];  // one per pause, in the same order as metrics.pauses
  summary: string;     // "6 pauses: 4 at sentence ends, 2 mid-sentence."
  detail: string;      // what that tends to mean, hedged
};

const CLOSERS = /["'”’)\]]+$/;
const endOf = (text: string) => text.trim().replace(CLOSERS, "");
const bare = (text: string) => text.toLowerCase().replace(/[^a-z']/g, "");
const FILLERS = new Set<string>(FILLER_WORDS.map((w) => bare(w)));

export function kindAfter(word: string): PauseKind {
  const end = endOf(word);
  if (/(\.|\?|!|…)$/.test(end)) return FILLERS.has(bare(end)) ? "mid" : "sentence";
  if (/(,|;|:|-|–|—)$/.test(end)) return FILLERS.has(bare(end)) ? "mid" : "clause";
  return "mid";
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function pauseQuality(pauses: Pause[], words: TranscriptWord[], dramatic = false): PauseQuality | null {
  if (pauses.length === 0 || words.length === 0) return null;
  if (words.length >= MIN_WORDS && !words.some((w) => /[.?!,;:…]/.test(w.text))) return null;

  // a pause starts where the word before it ends (lib/metrics/pauses.ts)
  const byEnd = new Map<number, string>();
  for (const w of words) byEnd.set(w.end, w.text);

  let sentence = 0, clause = 0, mid = 0, longAtEnd = 0, afterFiller = 0;
  const kinds = pauses.map((p) => {
    const before = byEnd.get(p.startMs);
    const kind: PauseKind = before === undefined ? "mid" : kindAfter(before);
    if (kind === "sentence") { sentence++; if (p.durationMs > LONG_END_MS) longAtEnd++; }
    else if (kind === "clause") clause++;
    else { mid++; if (before !== undefined && FILLERS.has(bare(before))) afterFiller++; }
    return kind;
  });
  const total = pauses.length;

  const parts = [
    sentence && `${sentence} at ${sentence === 1 ? "a sentence end" : "sentence ends"}`,
    clause && `${clause} after a comma`,
    mid && `${mid} mid-sentence`,
  ].filter(Boolean) as string[];
  const summary = parts.length === 1
    ? total === 1
      ? `Your pause was ${sentence ? "at a sentence end" : clause ? "after a comma" : "mid-sentence"}.`
      : `All ${total} pauses were ${sentence ? "at sentence ends" : clause ? "after commas" : "mid-sentence"}.`
    : `${plural(total, "pause", "pauses")}: ${parts.join(", ")}.`;

  const notes: string[] = [];
  if (sentence) {
    notes.push(longAtEnd
      ? `A pause at a sentence end usually helps, but ${longAtEnd === sentence && sentence > 1 ? "these were" : longAtEnd === 1 ? "one was" : `${longAtEnd} were`} over ${LONG_END_MS / 1000} seconds, which can feel like losing your place unless it was on purpose.`
      : "A pause at a sentence end usually helps, as long as it isn't too long.");
  }
  if (mid) {
    notes.push(dramatic
      ? "In a dramatic reading a mid-sentence pause can be on purpose; if it wasn't, it can sound like hesitation."
      : `Mid-sentence pauses can sound like hesitation${afterFiller ? `, especially ${afterFiller === 1 ? "one right after a filler word" : `${afterFiller} right after filler words`}` : ""}.`);
  }
  notes.push("Based on the transcript's punctuation, which speech recognition can get wrong.");

  return { total, sentence, clause, mid, longAtEnd, afterFiller, kinds, summary, detail: notes.join(" ") };
}
