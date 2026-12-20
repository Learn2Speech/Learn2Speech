import type { TranscriptWord } from "@/lib/transcription/types";
import type {FillerHit} from "@/lib/metrics/types";

// SUMMARY: finds filler words ("um", "uh"...) in the transcript and records when each was said.
// Only single-word fillers are counted. "like" is left out on purpose because it is often a
// normal word ("I like this idea"), so counting it would punish correct speech.
// Exported so the live filler counter on the Record page (lib/live-fillers) counts the same words.
export const FILLER_WORDS = ["um", "uh", "hmm", "eh", "err", "ah"];

// The day each word started being counted, so comparisons across takes only use words both takes could have
// counted (lib/metrics/filler-breakdown.ts). Adding a word: add it here with that day's date too, or the filler
// breakdown would call it "new" next to every old recording. Removing a word: remove it here as well.
// (A test checks every word in FILLER_WORDS has a date.)
export const FILLER_COUNTED_SINCE: Record<string, string> = {
  um: "2026-10-19", uh: "2026-10-19", hmm: "2026-10-19", eh: "2026-10-19", err: "2026-10-19", ah: "2026-10-19",
};

// AssemblyAI is told to keep fillers in the transcript (disfluencies: true), otherwise they
// would be removed before we could count them.
export function findFillers(words: TranscriptWord[]): FillerHit[] {
  const fillers: FillerHit[] = [];                  

  for (const word of words) {              
    const cleaned = word.text
      .toLowerCase()                             
      .replace(/[^a-z']/g, "");                 

    if (FILLER_WORDS.includes(cleaned)) {                 
      fillers.push({ word: cleaned, startMs: word.start }); 
    }
  }
  return fillers;
}