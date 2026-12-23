// Q&A practice: after an impromptu run, a coach asks follow-up questions and reacts to each spoken answer.
// The shapes shared by the server (app/api/qa) and the session page (components/qa). Tables: migration 0017.

export type Difficulty = "friendly" | "judge" | "grill";
export type Score = "strong" | "okay" | "weak";

// How long an answer may run, and who the coach is at each level
export const DIFFICULTIES: Record<Difficulty, { label: string; seconds: number; who: string }> = {
  friendly: { label: "Friendly", seconds: 60, who: "A friendly teacher who wants you to say more" },
  judge: { label: "Judge", seconds: 60, who: "A fair judge who asks for reasons and examples" },
  grill: { label: "Grill", seconds: 90, who: "A tough judge who pushes on your weakest points" },
};
export const DIFFICULTY_NAMES = Object.keys(DIFFICULTIES) as Difficulty[];
export const isDifficulty = (x: unknown): x is Difficulty => typeof x === "string" && x in DIFFICULTIES;

export const ROUND_SIZES = [3, 5, 8] as const;
export type RoundSize = (typeof ROUND_SIZES)[number];
export const isRoundSize = (x: unknown): x is RoundSize => (ROUND_SIZES as readonly unknown[]).includes(x);

export const MAX_ATTEMPTS = 2; // the first answer plus one "Try again"
export const GRACE_MS = 3000; // a little past the time limit is still accepted (the stop is pressed late, encoding ends late)

// What the coach says back. Claude writes these words; the filler count and the length come from our code.
export type Evaluation = {
  reaction: string; // one or two sentences, spoken aloud
  answered: Score;  // did it answer the question
  support: Score;   // reasons, examples, evidence
  clarity: Score;   // easy to follow
  tip: string;      // one thing to do next time
  stronger: string; // a stronger answer, under 60 words
};

export type Question = { text: string; flagId: string | null };

export type AnswerRow = {
  id: string;
  question_index: number;
  attempt: number;
  status: "transcribing" | "evaluating" | "done" | "failed" | "silent";
  transcript: string | null;
  duration_ms: number | null;
  filler_count: number | null;
  evaluation: Evaluation | null;
  created_at: string;
};

export type RoundRow = {
  id: string;
  recording_id: string;
  difficulty: Difficulty;
  questions: Question[];
  from_flags: boolean;
  status: "active" | "done";
  current_index: number;
  created_at: string;
  finished_at: string | null;
};

export type FlagRow = {
  id: string;
  recording_id: string;
  question: string;
  difficulty: Difficulty;
  first_evaluation: Evaluation;
  latest_evaluation: Evaluation;
  created_at: string;
  updated_at: string;
};

export const SCORE_LABEL: Record<Score, string> = { strong: "Strong", okay: "Okay", weak: "Weak" };
export const SCORE_PARTS = [
  ["answered", "Answered the question"],
  ["support", "Reasons and examples"],
  ["clarity", "Easy to follow"],
] as const;
