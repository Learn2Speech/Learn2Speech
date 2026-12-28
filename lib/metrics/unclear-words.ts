// Unclear words (M7): the few words the transcriber was least sure of, as "words to say more clearly". Uses the
// confidence AssemblyAI gives every word (already saved in the transcript), so old recordings get it and nothing
// new is stored. Shown only to the recording's owner, on its results page: not in the printable report or the
// share card, which can be passed on.
//
// Care points:
// - Confidence isn't pronunciation. It also drops with background noise, a quiet or far-away mic, fast speech
//   and unusual words, so the wording always says the transcriber found them unclear, never that they were said
//   wrong.
// - Fairness: recognizers are often less sure on accented speech. So the list is capped at MAX_WORDS, a word only
//   counts below THRESHOLD, and when more than WHOLE_TAKE_SHARE of the take is below it, no single words are
//   picked out at all (the whole recording was hard to hear, and a long list would be unfair and useless).
//   Nothing here is compared between people.
// - Names and jargon score low even when said perfectly: a capitalised word that isn't starting a sentence is
//   treated as a name and skipped ("I", "I'm" are fine). Numbers, fillers and words under MIN_LETTERS letters
//   are skipped too. The page also lets you hide a word for the visit.
// - THRESHOLD is deliberately low (0.5, not the 0.6 first suggested) until it's checked against real recordings,
//   including an accented one: a short list of truly unclear words beats a long one with false alarms.
// - The same word said several times shows once, at its least clear moment, with how often it was unclear.
import type { TranscriptWord } from "@/lib/transcription/types";
import { FILLER_WORDS } from "@/lib/metrics/fillers";

export const THRESHOLD = 0.5;
export const MAX_WORDS = 5;
export const MIN_LETTERS = 3;
export const MIN_ELIGIBLE = 30;
export const WHOLE_TAKE_SHARE = 0.15;

export type UnclearWord = {
  word: string;       // as it appears in the transcript, without punctuation ("Photosynthesis" stays capitalised if it began a sentence)
  index: number;      // position in transcript.words of its least clear moment
  startMs: number;
  endMs: number;
  confidence: number; // 0 to 1
  times: number;      // how many times this word came out unclear
};

export type UnclearResult =
  | { kind: "words"; words: UnclearWord[] }
  | { kind: "take"; share: number }; // too much of the take was unclear to single words out

const FILLERS = new Set<string>(FILLER_WORDS);
const strip = (text: string) => text.replace(/^[^\p{L}\p{N}']+|[^\p{L}\p{N}']+$/gu, "");
const endsSentence = (text: string) => /[.?!…]["'”’)\]]*$/.test(text.trim());

// Could this word be judged at all? (letters only, long enough, not a filler, not a name)
export function eligible(words: TranscriptWord[], i: number): boolean {
  const w = words[i];
  if (typeof w.confidence !== "number" || !Number.isFinite(w.confidence)) return false;
  const text = strip(w.text);
  if (/\d/.test(text) || !/^[\p{L}']+$/u.test(text)) return false;
  if (text.replace(/'/g, "").length < MIN_LETTERS) return false;
  if (FILLERS.has(text.toLowerCase())) return false;
  const startsSentence = i === 0 || endsSentence(words[i - 1].text);
  if (/^\p{Lu}/u.test(text) && !startsSentence && !/^I('|$)/.test(text)) return false; // a name or jargon
  return true;
}

function lowWords(words: TranscriptWord[]) {
  const judged = words.map((_, i) => i).filter((i) => eligible(words, i));
  const low = judged.length < MIN_ELIGIBLE ? [] : judged.filter((i) => words[i].confidence < THRESHOLD);
  return { low, share: low.length ? low.length / judged.length : 0 };
}

// Every position that counts as unclear, for code that needs to know where rather than show a short list
// (lib/metrics/moments.ts). Empty whenever the list below would name no words.
export function unclearPositions(words: TranscriptWord[]): number[] {
  const { low, share } = lowWords(words);
  return share > WHOLE_TAKE_SHARE ? [] : low;
}

export function unclearWords(words: TranscriptWord[]): UnclearResult | null {
  const { low, share } = lowWords(words);
  if (low.length === 0) return null;
  if (share > WHOLE_TAKE_SHARE) return { kind: "take", share };

  const byWord = new Map<string, UnclearWord>();
  for (const i of low) {
    const w = words[i];
    const key = strip(w.text).toLowerCase();
    const seen = byWord.get(key);
    if (!seen) byWord.set(key, { word: strip(w.text), index: i, startMs: w.start, endMs: w.end, confidence: w.confidence, times: 1 });
    else {
      seen.times++;
      if (w.confidence < seen.confidence) Object.assign(seen, { word: strip(w.text), index: i, startMs: w.start, endMs: w.end, confidence: w.confidence });
    }
  }
  const list = [...byWord.values()].sort((a, b) => a.confidence - b.confidence || a.index - b.index).slice(0, MAX_WORDS);
  return { kind: "words", words: list };
}
