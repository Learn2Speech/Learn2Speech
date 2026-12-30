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

// The answer checklist the coach ticks for every answer (true = done). Two more checks, time and fillers, come
// from our own counts (lib/qa/feedback.ts). Each has a way to practice it, used by the summary's plan.
// Interview rounds (lib/interview) use their own four checks. Which list a round uses: checksFor(kind).
export type SpeechCheck = "point_first" | "reason" | "example" | "on_question" | "strong_finish";
export type InterviewCheck = "direct" | "specific" | "learned" | "role";
export type Check = SpeechCheck | InterviewCheck;
type CheckInfo = { key: Check; label: string; goal: string; practice: string };
export const CHECKS: CheckInfo[] = [
  { key: "point_first", label: "Gave your answer in the first sentence", goal: "Answer in your first sentence", practice: "Start every answer with \"Yes, because...\", \"No, because...\" or \"I think... because...\" before anything else." },
  { key: "reason", label: "Explained why", goal: "Always say why", practice: "After your point, say \"The main reason is...\" and finish that sentence before adding more." },
  { key: "example", label: "Backed it up with an example", goal: "Add one real example", practice: "Add \"For example...\" with one real case: something you saw, read, or that happened to someone you know." },
  { key: "on_question", label: "Stayed on the question", goal: "Stay on the question", practice: "Repeat the question's key words in your first sentence, then check each sentence still answers it." },
  { key: "strong_finish", label: "Ended with a clear point", goal: "End on your point", practice: "Finish with \"So...\" and your point again in one short sentence, then stop talking." },
];
export const INTERVIEW_CHECKS: CheckInfo[] = [
  { key: "direct", label: "Answered the question directly", goal: "Answer the question first", practice: "Open with one sentence that answers exactly what was asked, then give the details." },
  { key: "specific", label: "Gave a specific example", goal: "Tell one real story", practice: "Pick one real moment: say when it was, what you did yourself, and what happened." },
  { key: "learned", label: "Said what you learned", goal: "Say what you learned", practice: "Add \"What I learned was...\" before you finish, in one sentence." },
  { key: "role", label: "Tied it to the role", goal: "Connect it to the role", practice: "End with \"That's why I'd be good at...\" and name something this role needs." },
];

// What a round is about: a recording (speech Q&A) or an interview type (lib/interview). Migration 0019.
export type QaKind = "speech" | "interview";
export const checksFor = (kind: QaKind = "speech") => (kind === "interview" ? INTERVIEW_CHECKS : CHECKS);
export const isCheck = (x: unknown): x is Check => [...CHECKS, ...INTERVIEW_CHECKS].some((c) => c.key === x);

// A model answer, in the four parts of a strong spoken answer, so the structure can be learned (Point, Reason,
// Example, Close: what speech and debate coaches call PREP)
export type ModelAnswer = { point: string; reason: string; example: string; close: string };
export const MODEL_PARTS = [
  ["point", "Point", "Answer the question straight away"],
  ["reason", "Reason", "Say why"],
  ["example", "Example", "Prove it with one case"],
  ["close", "Close", "Land the point again"],
] as const;
// Interview model answers use the same four slots with interview names
export const INTERVIEW_MODEL_PARTS = [
  ["point", "Answer", "Answer the question straight away"],
  ["reason", "Example", "One real moment"],
  ["example", "What you learned", "What it taught you"],
  ["close", "Why it fits", "Connect it to the role"],
] as const;
export const modelPartsFor = (kind: QaKind = "speech") => (kind === "interview" ? INTERVIEW_MODEL_PARTS : MODEL_PARTS);

// What the coach says back. Claude writes these words; the filler count and the length come from our code.
// Answers saved before the 2026-12-23 feedback update have only the first six fields.
export type Evaluation = {
  reaction: string; // one or two sentences, spoken aloud
  answered: Score;  // did it answer the question
  support: Score;   // reasons, examples, evidence
  clarity: Score;   // easy to follow
  tip: string;      // the one thing to fix first
  stronger: string; // the model answer as one paragraph (the four parts joined), to read or hear
  checklist?: Partial<Record<Check, boolean>>; // one kind's full set of checks
  wentWell?: string;                           // one specific thing that worked
  fixLine?: { said: string; better: string };  // a few words they really said, and a better way to say them
  model?: ModelAnswer;
  next?: string;                               // one practice step for this question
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
  recording_id: string | null; // null for an interview round
  kind?: QaKind;               // missing before migration 0019 (then it's a speech round)
  context?: unknown;           // an interview round's { type, purpose }, read with lib/interview/bank.ts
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
  recording_id: string | null;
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
