// Feedback worked out in our code rather than by Claude: the coach's mood after an answer, the two checklist items
// that come from our own counts (time and filler words), and reading the coach's reply while it is still streaming
// in, so each part shows on screen the moment it's written. Pure, so it can be tested.
import { partialString } from "@/lib/qa/partial-json";
import { CHECKS, INTERVIEW_CHECKS, type Check, type Evaluation, type ModelAnswer, type Score } from "@/lib/qa/types";

const POINTS: Record<Score, number> = { strong: 2, okay: 1, weak: 0 };

// How the coach looks after an answer (components/qa/coach.tsx), from the three scores (0 to 6 points)
export type Mood = "great" | "good" | "work";
export function moodOf(e: Pick<Evaluation, "answered" | "support" | "clarity">): Mood {
  const points = POINTS[e.answered] + POINTS[e.support] + POINTS[e.clarity];
  return points >= 5 ? "great" : points >= 3 ? "good" : "work";
}
export const MOOD_WORDS: Record<Mood, string> = { great: "Great answer", good: "Good start", work: "Let's work on this one" };

// Time: at least a third of the time limit (an answer shorter than that rarely has a reason and an example), and
// not cut off by the clock. Fillers: at most one every 15 seconds (a short pause sounds better than an "um").
export type CountCheck = { key: "time" | "fillers"; label: string; met: boolean; note: string };
export function countChecks(durationMs: number | null, fillers: number | null, limitSeconds: number): CountCheck[] {
  const checks: CountCheck[] = [];
  if (durationMs !== null) {
    const s = Math.round(durationMs / 1000);
    const short = s < limitSeconds / 3, over = s >= limitSeconds;
    checks.push({
      key: "time", label: "Used your time well", met: !short && !over,
      note: short ? `${s} seconds. Aim for ${Math.round(limitSeconds / 2)} or more.` : over ? "The clock ran out. Land your point sooner." : `${s} of ${limitSeconds} seconds.`,
    });
  }
  if (fillers !== null && durationMs !== null) {
    const allowed = Math.max(1, Math.floor(durationMs / 15000));
    checks.push({
      key: "fillers", label: "Few filler words", met: fillers <= allowed,
      note: `${fillers} filler ${fillers === 1 ? "word" : "words"}${fillers > allowed ? `. Aim for ${allowed} or fewer: pause instead.` : "."}`,
    });
  }
  return checks;
}

// What has arrived of the coach's reply so far. Strings show as they are written; scores and ticks once complete.
export type PartialEvaluation = {
  reaction?: string; reactionDone: boolean;
  answered?: Score; support?: Score; clarity?: Score;
  checklist?: Partial<Record<Check, boolean>>;
  wentWell?: string; tip?: string; said?: string; better?: string;
  model: Partial<ModelAnswer>; next?: string;
};
const SCORE_RE = (key: string) => new RegExp(`"${key}"\\s*:\\s*"(strong|okay|weak)"`);
const BOOL_RE = (key: string) => new RegExp(`"${key}"\\s*:\\s*(true|false)`);

export function partialEvaluation(json: string): PartialEvaluation {
  const text = (key: string) => partialString(json, key)?.text || undefined;
  const reaction = partialString(json, "reaction");
  const score = (key: string) => json.match(SCORE_RE(key))?.[1] as Score | undefined;
  const checklist: Partial<Record<Check, boolean>> = {};
  for (const { key } of [...CHECKS, ...INTERVIEW_CHECKS]) {
    const m = json.match(BOOL_RE(key));
    if (m) checklist[key] = m[1] === "true";
  }
  return {
    reaction: reaction?.text, reactionDone: Boolean(reaction?.complete),
    answered: score("answered"), support: score("support"), clarity: score("clarity"),
    checklist: Object.keys(checklist).length ? checklist : undefined,
    wentWell: text("went_well"), tip: text("tip"), said: text("said"), better: text("better"),
    model: { point: text("model_point"), reason: text("model_reason"), example: text("model_example"), close: text("model_close") },
    next: text("next_step"),
  };
}
