// Time vs target (M6): how close a run was to the length it was meant to be. Impromptu and script runs only;
// free practice has no target, so it gets nothing.
//
// Care points:
// - Impromptu: the target is the run's own target_seconds (any length from 0:30 to 5:00, migration 0010). The
//   "Use of time" rating stays exactly as it was (rateTimeUse in lib/impromptu/topics.ts, saved with the
//   feedback, and Claude's comment was written to match it); this only adds the plain gap beside it ("12 seconds
//   under"), so there is one time check, not two.
// - "On time" means within ON_TIME_SHARE (10%) of the target. That is tighter than the Strong band (15%) on
//   purpose: "on time" is a claim about the clock, the rating is a judgement, and 13% under can still be Strong.
// - Script: there's no saved target, so it's estimated from the script's word count and the pace range the run
//   was judged on (120 to 160 words a minute, or the typed topic's range). Inside that range is on time; outside,
//   the gap is measured to the nearest end, so a slow but steady speaker isn't told they ran over. Scripts under
//   MIN_SCRIPT_WORDS are too short for an estimate to mean anything. When part of the script was skipped, the
//   wording says that's part of why it ran short.
import { DEFAULT_PACE, type PaceRange } from "@/lib/topic/speech-types";
import { formatClock } from "@/lib/impromptu/topics";

export const ON_TIME_SHARE = 0.1;
export const MIN_SCRIPT_WORDS = 30;
const SKIPPED_BELOW = 90; // script coverage, percent

export type TimeVsTarget = {
  diffSeconds: number;   // actual minus target (or the nearest end of the script range), rounded; 0 when on time
  onTime: boolean;
  phrase: string;        // "on time", "12 seconds under", "1 minute 5 seconds over"
  detail: string;        // one sentence with the numbers behind it
};

export function lengthWords(seconds: number): string {
  const s = Math.round(Math.abs(seconds));
  if (s < 60) return `${s} second${s === 1 ? "" : "s"}`;
  const m = Math.floor(s / 60), rest = s % 60;
  const mins = `${m} minute${m === 1 ? "" : "s"}`;
  return rest ? `${mins} ${rest} second${rest === 1 ? "" : "s"}` : mins;
}

const gapPhrase = (diff: number) => (diff === 0 ? "on time" : `${lengthWords(diff)} ${diff < 0 ? "under" : "over"}`);

// Impromptu: against the run's own target length
export function impromptuTime(actualSeconds: number, targetSeconds: number): TimeVsTarget | null {
  if (!(targetSeconds > 0) || !(actualSeconds >= 0)) return null;
  const raw = actualSeconds - targetSeconds;
  const onTime = Math.abs(raw) <= targetSeconds * ON_TIME_SHARE;
  const diffSeconds = onTime ? 0 : Math.round(raw);
  const phrase = gapPhrase(diffSeconds);
  const detail = `You spoke for ${formatClock(actualSeconds)} of a ${formatClock(targetSeconds)} target${onTime ? ", within 10%" : ""}.`;
  return { diffSeconds, onTime, phrase, detail };
}

// Script: against how long the script takes at the pace range the run was judged on
export function scriptTime(actualSeconds: number, scriptWords: number, coverage: number, pace: PaceRange = DEFAULT_PACE): TimeVsTarget | null {
  if (scriptWords < MIN_SCRIPT_WORDS || !(actualSeconds > 0)) return null;
  // whole seconds first, so the gap always matches the clock times shown beside it
  const shortest = Math.round((scriptWords / pace.high) * 60); // at the fast end
  const longest = Math.round((scriptWords / pace.low) * 60);   // at the slow end
  const actual = Math.round(actualSeconds);
  const diffSeconds = actual < shortest ? actual - shortest : actual > longest ? actual - longest : 0;
  const onTime = diffSeconds === 0;
  const phrase = gapPhrase(diffSeconds);
  const range = `At ${pace.low} to ${pace.high} words a minute your script takes ${formatClock(shortest)} to ${formatClock(longest)}; you took ${formatClock(actualSeconds)}.`;
  const skipped = diffSeconds < 0 && coverage < SKIPPED_BELOW ? ` You skipped part of it, which is part of why it ran short.` : "";
  return { diffSeconds, onTime, phrase, detail: range + skipped };
}
