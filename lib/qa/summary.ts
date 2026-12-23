// The end-of-round summary, worked out in code from the saved scores (no extra Claude call), so it is free and the
// same every time. Each question counts once: its latest finished try.
import { SCORE_PARTS, type AnswerRow, type Evaluation, type Score } from "@/lib/qa/types";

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

export function roundSummary(asked: number, answers: AnswerRow[]): RoundSummary {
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
    return { asked, answered: 0, parts, best: null, focus: null, fillers, averageSeconds, headline: "No answers yet in this round." };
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
  return { asked, answered: done.length, parts, best, focus, fillers, averageSeconds, headline };
}
