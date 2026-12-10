// Shapes for body-language analysis. The flags and numbers are worked out in code (lib/body/analyze.ts);
// Claude only writes the "why" and "fix" sentences for each flag, plus the verdict and summary.

// The parts of the outline that can turn red. Left and right are the SPEAKER's own left and right.
export type BodyPart = "head" | "torso" | "leftArm" | "rightArm" | "legs";

export type FlagKind = "armsCrossed" | "sway" | "lookAway" | "lookDown" | "faceTouch" | "handHidden" | "stiff"
  // good moments (tone "good"): shown in green, with what to keep doing
  | "openGestures" | "steadyFacing" | "planted";
export const GOOD_KINDS: ReadonlySet<FlagKind> = new Set(["openGestures", "steadyFacing", "planted"]);

export type BodyFlag = {
  id: string; // kind + start time, unique in one video
  kind: FlagKind;
  parts: BodyPart[];
  startMs: number;
  endMs: number;
  repeats: number; // how many times this kind happened in the whole video (only the longest ones become stops)
  side?: "left" | "right"; // which arm, for one-arm flags
  tone?: "good"; // a good moment to keep doing; missing = something to fix (older results have no tone)
};

export type BodyMetrics = {
  facingPct: number | null; // % of the time the speaker faced the camera (null: face not seen enough)
  gesturesPerMin: number | null; // clear hand movements per minute (null: hands not seen enough)
  handsVisiblePct: number | null;
  swayCount: number; // episodes of side-to-side swaying
  legsInView: boolean; // false: leg flags are skipped instead of guessed
  personPct: number; // % of frames where a person was found at all
};

export type BodyAnalysis = { metrics: BodyMetrics; flags: BodyFlag[] };

// What a flag says on screen. title comes from our code; why and fix from Claude (or our fallback text).
export type FlagNote = { title: string; why: string; fix: string };
export type NotedFlag = BodyFlag & FlagNote;

// Saved in recordings.feedback.body (only the server writes feedback).
export type BodyFeedback = {
  version: 1;
  metrics: BodyMetrics;
  flags: NotedFlag[];
  verdict: string; // one short sentence, the answer first
  summary: string;
  strengths: string[];
  framesSent: number; // still frames Claude saw (0 = numbers only)
  written: "claude" | "fallback"; // fallback: Claude's part failed, so the text is our own
};
