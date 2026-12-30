// The end-of-round summary, worked out in code from the saved scores (no extra Claude call), so it is free and the
// same every time. Each question counts once: its latest finished try.
import { countChecks } from "@/lib/qa/feedback";
import { INTERVIEW_LEVELS } from "@/lib/interview/bank";
import { checksFor, CHECKS, DIFFICULTIES, DIFFICULTY_NAMES, INTERVIEW_CHECKS, SCORE_PARTS, type AnswerRow, type Difficulty, type Evaluation, type QaKind, type Score } from "@/lib/qa/types";

const POINTS: Record<Score, number> = { strong: 2, okay: 1, weak: 0 };
type Part = (typeof SCORE_PARTS)[number][0];

export type RoundSummary = {
  asked: number;
  answered: number; // questions with a finished answer
  parts: { part: Part; label: string; strong: number; okay: number; weak: number }[];
  best: string | null;  // the part that went best, in words
  focus: string | null; // the part to work on, in words
  fillers: number;
  averageSeconds: number | null;
  headline: string;
  // the answer checklist across the round, weakest first (only answers that have it: older ones don't)
  checks: { key: string; label: string; met: number; of: number }[];
  // what to practice next, most useful first (at most 3), each with how
  plan: { title: string; detail: string }[];
};

// The latest finished try at each question
export function latestAnswers(answers: AnswerRow[]): Map<number, AnswerRow & { evaluation: Evaluation }> {
  const latest = new Map<number, AnswerRow & { evaluation: Evaluation }>();
  for (const a of answers) {
    if (a.status !== "done" || !a.evaluation) continue;
    const had = latest.get(a.question_index);
    if (!had || a.attempt > had.attempt) latest.set(a.question_index, a as AnswerRow & { evaluation: Evaluation });
  }
  return latest;
}

export function roundSummary(asked: number, answers: AnswerRow[], difficulty: Difficulty = "judge", limitSeconds = DIFFICULTIES[difficulty].seconds, kind: QaKind = "speech"): RoundSummary {
  const done = [...latestAnswers(answers).values()];
  const parts = SCORE_PARTS.map(([part, label]) => {
    const c = { part, label, strong: 0, okay: 0, weak: 0 };
    for (const a of done) c[a.evaluation[part]]++;
    return c;
  });
  const fillers = done.reduce((n, a) => n + (a.filler_count ?? 0), 0);
  const timed = done.filter((a) => a.duration_ms !== null);
  const averageSeconds = timed.length ? Math.round(timed.reduce((n, a) => n + a.duration_ms!, 0) / timed.length / 1000) : null;
  if (done.length === 0) {
    return { asked, answered: 0, parts, best: null, focus: null, fillers, averageSeconds, headline: "No answers yet in this round.", checks: [], plan: [] };
  }
  const score = (p: (typeof parts)[number]) => (p.strong * POINTS.strong + p.okay * POINTS.okay) / done.length;
  // ties are named together, so the summary never picks one of two equal parts at random
  const high = Math.max(...parts.map(score)), lowest = Math.min(...parts.map(score));
  const names = (list: typeof parts) => list.map((p) => p.label.toLowerCase()).join(" and ");
  const tops = parts.filter((p) => score(p) === high), lows = parts.filter((p) => score(p) === lowest);
  const even = high === lowest;
  const best = !even && tops.some((p) => p.strong > 0) ? names(tops) : null;
  const focus = !even ? names(lows) : null;
  const allStrong = parts.every((p) => p.strong === done.length);
  const headline = allStrong ? `Strong on every answer. Try a harder level next.`
    : best && focus ? `Best at: ${best}. Work on: ${focus}.`
    : focus ? `Work on: ${focus}.`
    : even && high >= POINTS.okay ? "Even across the board. Try the stronger answers out loud to move up."
    : "Every part has room to grow. Try the stronger answers out loud.";
  const checks = roundChecks(done, limitSeconds, kind);
  const plan = roundPlan(done, checks, difficulty, allStrong, kind);
  return { asked, answered: done.length, parts, best, focus, fillers, averageSeconds, headline, checks, plan };
}

function roundChecks(done: (AnswerRow & { evaluation: Evaluation })[], limitSeconds: number, kind: QaKind): RoundSummary["checks"] {
  const list: RoundSummary["checks"] = [];
  for (const { key, label } of checksFor(kind)) {
    const judged = done.filter((a) => typeof a.evaluation.checklist?.[key] === "boolean");
    if (judged.length) list.push({ key, label, met: judged.filter((a) => a.evaluation.checklist![key]).length, of: judged.length });
  }
  for (const kind of ["time", "fillers"] as const) {
    const results = done.flatMap((a) => countChecks(a.duration_ms, a.filler_count, limitSeconds).filter((c) => c.key === kind));
    if (results.length) list.push({ key: kind, label: results[0].label, met: results.filter((c) => c.met).length, of: results.length });
  }
  // weakest first; ties keep the checklist's own order (the order an answer is built in)
  return list.map((c, i) => ({ c, i })).sort((a, b) => a.c.met / a.c.of - b.c.met / b.c.of || a.i - b.i).map(({ c }) => c);
}

const COUNT_PRACTICE: Record<string, { title: string; detail: string }> = {
  time: { title: "Say more in each answer", detail: "Use the time: give your point, a reason and an example before you stop. That alone usually fills half the time." },
  fillers: { title: "Pause instead of saying um", detail: "When you need a second, close your mouth and pause. A one-second pause sounds confident; an um doesn't." },
};

function roundPlan(done: (AnswerRow & { evaluation: Evaluation })[], checks: RoundSummary["checks"], difficulty: Difficulty, allStrong: boolean, kind: QaKind): RoundSummary["plan"] {
  const plan: RoundSummary["plan"] = [];
  // the habits missed in at least a third of the answers, weakest first
  for (const c of checks) {
    if (plan.length === 2 || c.met / c.of > 2 / 3) continue;
    const habit = [...CHECKS, ...INTERVIEW_CHECKS].find((h) => h.key === c.key);
    plan.push(habit ? { title: habit.goal, detail: habit.practice } : COUNT_PRACTICE[c.key]);
  }
  // the weakest answer, to say again with its model answer as a guide
  const score = (a: AnswerRow & { evaluation: Evaluation }) => POINTS[a.evaluation.answered] + POINTS[a.evaluation.support] + POINTS[a.evaluation.clarity];
  const weakest = [...done].sort((a, b) => score(a) - score(b) || a.question_index - b.question_index)[0];
  if (weakest && score(weakest) < 5) {
    plan.push({ title: `Say question ${weakest.question_index + 1} again`, detail: "Read its model answer once, put it away, and answer out loud in your own words, using the same four parts." });
  }
  const harder = DIFFICULTY_NAMES[DIFFICULTY_NAMES.indexOf(difficulty) + 1];
  const levels = kind === "interview" ? INTERVIEW_LEVELS : DIFFICULTIES;
  if (allStrong || plan.length === 0) {
    plan.push(harder
      ? { title: `Try the ${levels[harder].label} level`, detail: `You're ready for harder questions. ${levels[harder].who}.` }
      : kind === "interview"
        ? { title: "Keep it sharp", detail: "Try another interview type at the Tough level. New questions are new practice." }
        : { title: "Keep it sharp", detail: "Do a new impromptu speech and a Grill round on it. Every new topic is new practice." });
  }
  return plan.slice(0, 3);
}
