// The pre-speech warm-up (app/(app)/warm-up): the steps and the breathing timer. Pure, so tests can check it.
//
// Content rules: short and concrete (what to do, for how long), about speaking only. No advice about anxiety,
// health or medicine, and no promises about what it will do for you. Nothing is saved: ticks reset when the
// page is left.

export type Step = {
  id: "breathe" | "voice" | "time" | "setup" | "go";
  title: string;
  lead: string;          // one sentence: what this step is
  checks: string[];      // the things to tick off (none on the last step)
};

export const STEPS: Step[] = [
  { id: "breathe", title: "Breathe", lead: "Three slow breaths: in for 4 seconds, out for 6. Press Start and follow the circle.", checks: [] },
  { id: "voice", title: "Warm up your voice", lead: "About a minute. Do each one, then tick it.",
    checks: [
      "Roll your shoulders back twice and let your jaw hang loose.",
      "Hum one note for 5 seconds, low, then high.",
      "Say \u201cred leather, yellow leather\u201d three times: slowly, then faster.",
      "Say your first sentence out loud once.",
    ] },
  { id: "time", title: "Check your time", lead: "Know your limit before you start, so the ending isn't rushed.",
    checks: [
      "I know how long I have.",
      "I know what I'll say by the halfway point.",
      "I know my last sentence.",
    ] },
  { id: "setup", title: "Set up", lead: "Thirty seconds to make the recording a fair one.",
    checks: [
      "A quiet spot, door closed, notifications off.",
      "The microphone isn't covered, and is about an arm's length away.",
      "Water nearby, notes where I can see them.",
    ] },
  { id: "go", title: "Go", lead: "That's it. Start when you're ready, with the first sentence you practiced in step 2.", checks: [] },
];

// --- breathing: in 4 s, out 6 s, 3 rounds -------------------------------------------------------------------

export const BREATH = { inMs: 4000, outMs: 6000, rounds: 3 };
export const BREATH_TOTAL_MS = (BREATH.inMs + BREATH.outMs) * BREATH.rounds;

export type BreathState =
  | { phase: "in" | "out"; round: number; secondsLeft: number; progress: number } // progress 0..1 through this phase
  | { phase: "done" };

export function breathAt(elapsedMs: number): BreathState {
  if (elapsedMs >= BREATH_TOTAL_MS) return { phase: "done" };
  const cycle = BREATH.inMs + BREATH.outMs;
  const round = Math.floor(Math.max(0, elapsedMs) / cycle) + 1;
  const into = Math.max(0, elapsedMs) % cycle;
  const breathingIn = into < BREATH.inMs;
  const phaseMs = breathingIn ? BREATH.inMs : BREATH.outMs;
  const inPhase = breathingIn ? into : into - BREATH.inMs;
  return { phase: breathingIn ? "in" : "out", round, secondsLeft: Math.ceil((phaseMs - inPhase) / 1000), progress: inPhase / phaseMs };
}
