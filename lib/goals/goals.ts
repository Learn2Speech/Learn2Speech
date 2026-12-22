// Personal goals: a pace range, at most N filler words a minute, at most N long pauses a minute.
// Every finished result shows whether its take met them (components/results/metrics-cards.tsx).
//
// Where they live: the account's user_metadata.goals, like the weekly goal and "Start chart fresh". The owner is
// the only one who can change their own metadata, and deleting the account deletes it, so no new table and no
// migration are needed. Anyone could still write odd values with the login API directly, so the SERVER never
// trusts what's saved: readGoals checks every value again before a page uses it, and drops anything out of range.
//
// Goals are judged when a result is shown, never saved with a recording, so changing a goal re-judges every
// old recording without re-analyzing it. Claude's feedback doesn't know about them (that would change a paid call).
import { fillersPerMinute, rateMs } from "@/lib/metrics/filler-rate";
import type { SpeechMetrics } from "@/lib/metrics/types";

export type Goals = {
  pace: { low: number; high: number } | null;
  maxFillers: number | null; // filler words a minute
  maxPauses: number | null;  // long pauses a minute
};
export const NO_GOALS: Goals = { pace: null, maxFillers: null, maxPauses: null };

export const LIMITS = {
  pace: { min: 60, max: 250, minGap: 10 }, // words a minute; a range narrower than 10 is too tight to hit on purpose
  fillers: { min: 0, max: 20 },
  pauses: { min: 0, max: 30 },
};

const round1 = (n: number) => Math.round(n * 10) / 10;
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

// From what's saved in the account to goals the app can use. Anything missing, malformed or out of range is
// treated as "no goal" rather than fixed up, so a bad value can never show a wrong verdict.
export function readGoals(saved: unknown): Goals {
  if (!saved || typeof saved !== "object") return NO_GOALS;
  const s = saved as Record<string, unknown>;
  const p = s.pace as Record<string, unknown> | null | undefined;
  const pace = p && isNum(p.low) && isNum(p.high) && Number.isInteger(p.low) && Number.isInteger(p.high)
    && p.low >= LIMITS.pace.min && p.high <= LIMITS.pace.max && p.high - p.low >= LIMITS.pace.minGap
    ? { low: p.low, high: p.high } : null;
  const rate = (v: unknown, lim: { min: number; max: number }) => (isNum(v) && v >= lim.min && v <= lim.max ? round1(v) : null);
  return { pace, maxFillers: rate(s.maxFillers, LIMITS.fillers), maxPauses: rate(s.maxPauses, LIMITS.pauses) };
}

export const hasGoals = (g: Goals) => g.pace !== null || g.maxFillers !== null || g.maxPauses !== null;

// The goals form's text boxes (blank = no goal) to goals, or a message saying what to fix.
export type GoalsInput = { paceLow: string; paceHigh: string; maxFillers: string; maxPauses: string };
export function parseGoalsInput(input: GoalsInput): { goals: Goals } | { error: string } {
  const blank = (s: string) => s.trim() === "";
  const num = (s: string) => Number(s.trim().replace(",", "."));
  let pace: Goals["pace"] = null;
  if (!blank(input.paceLow) || !blank(input.paceHigh)) {
    if (blank(input.paceLow) || blank(input.paceHigh)) return { error: "Fill in both pace numbers, or leave both empty." };
    const low = num(input.paceLow), high = num(input.paceHigh);
    if (!Number.isInteger(low) || !Number.isInteger(high)) return { error: "Pace needs whole numbers, like 130 and 150." };
    if (low < LIMITS.pace.min || high > LIMITS.pace.max) return { error: `Pace goals go from ${LIMITS.pace.min} to ${LIMITS.pace.max} words a minute.` };
    if (high - low < LIMITS.pace.minGap) return { error: `Make the pace range at least ${LIMITS.pace.minGap} words wide, like 130 to 150.` };
    pace = { low, high };
  }
  const rate = (s: string, lim: { min: number; max: number }, name: string): number | null | string => {
    if (blank(s)) return null;
    const v = num(s);
    if (!Number.isFinite(v) || v < lim.min || v > lim.max) return `${name} goals go from ${lim.min} to ${lim.max} a minute.`;
    return round1(v);
  };
  const maxFillers = rate(input.maxFillers, LIMITS.fillers, "Filler word");
  if (typeof maxFillers === "string") return { error: maxFillers };
  const maxPauses = rate(input.maxPauses, LIMITS.pauses, "Long pause");
  if (typeof maxPauses === "string") return { error: maxPauses };
  return { goals: { pace, maxFillers, maxPauses } };
}

export type GoalCheck = {
  target: string;                // "130–150", "3 or fewer"
  met: boolean | null;           // null = can't judge this take
  detail: string;                // "Met", "8 too slow", "Over by 0.8", or why it wasn't judged
};
export type GoalChecks = { pace: GoalCheck | null; fillers: GoalCheck | null; pauses: GoalCheck | null };

const fmt = (n: number) => String(round1(n));

// Judges one take against the goals. The rates use the same rounding the results cards show, so a take shown as
// "3 per minute" meets a goal of 3. typedTopic: the speaker typed a topic. That kind of speech has
// its own pace target (lib/topic/speech-types.ts), which wins over a personal pace goal: a debate speech at 170 is
// on target even if your everyday goal is 130–150. Filler and pause goals apply to every take.
export function checkGoals(metrics: SpeechMetrics, durationMs: number, goals: Goals, typedTopic = false): GoalChecks {
  const minutes = durationMs / 60_000;
  const wpm = metrics.wordsPerMinute;
  const pace: GoalCheck | null = goals.pace && (() => {
    const { low, high } = goals.pace!;
    const target = `${low}–${high}`;
    if (typedTopic) return { target, met: null, detail: "Not used: this kind of speech has its own target" };
    if (!wpm) return { target, met: null, detail: "Too short to judge" };
    if (wpm < low) return { target, met: false, detail: `${low - wpm} too slow` };
    if (wpm > high) return { target, met: false, detail: `${wpm - high} too fast` };
    return { target, met: true, detail: "Met" };
  })();
  const judge = (r: number | null, max: number | null): GoalCheck | null => {
    if (max === null) return null;
    const target = `${fmt(max)} or fewer`;
    if (r === null) return { target, met: null, detail: "Too short to judge" };
    return r <= max ? { target, met: true, detail: "Met" } : { target, met: false, detail: `Over by ${fmt(round1(r - max))}` };
  };
  // fillers: over the speaking span, and only from 30 seconds (lib/metrics/filler-rate.ts); pauses: over the length
  const fillerRate = fillersPerMinute(metrics.fillerCount, rateMs(metrics, durationMs));
  const pauseRate = minutes ? round1(metrics.pauses.length / minutes) : null;
  return { pace, fillers: judge(fillerRate, goals.maxFillers), pauses: judge(pauseRate, goals.maxPauses) };
}

// "130–150 words a minute, 3 or fewer filler words a minute" for the goals row
export function describeGoals(g: Goals): string {
  const parts = [
    g.pace && `${g.pace.low}–${g.pace.high} words a minute`,
    g.maxFillers !== null && `${fmt(g.maxFillers)} or fewer filler words a minute`,
    g.maxPauses !== null && `${fmt(g.maxPauses)} or fewer long pauses a minute`,
  ].filter(Boolean);
  return parts.join(", ");
}
