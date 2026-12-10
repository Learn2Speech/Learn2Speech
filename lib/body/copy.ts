// The words for each flag, shared by the server (fallback text when Claude's part fails) and the player.
// Left and right are always the speaker's own side.
import type { BodyFlag, BodyPart, FlagKind } from "./types";

export const PART_LABEL: Record<BodyPart, string> = {
  head: "Head", torso: "Torso", leftArm: "Left arm", rightArm: "Right arm", legs: "Legs",
};

// "Both arms", "Right arm and head", "Torso and legs"
export function partsLabel(parts: BodyPart[]): string {
  if (parts.includes("leftArm") && parts.includes("rightArm")) {
    const rest = parts.filter((p) => p !== "leftArm" && p !== "rightArm").map((p) => PART_LABEL[p].toLowerCase());
    return ["Both arms", ...rest].join(" and ");
  }
  return parts.map((p, i) => (i === 0 ? PART_LABEL[p] : PART_LABEL[p].toLowerCase())).join(" and ");
}

const seconds = (ms: number) => {
  const s = Math.max(1, Math.round(ms / 1000));
  return s === 1 ? "1 second" : `${s} seconds`;
};

// What happened, in a few words. Decided by code, so it always matches the flag.
export function flagTitle(flag: Pick<BodyFlag, "kind" | "startMs" | "endMs">): string {
  const length = seconds(flag.endMs - flag.startMs);
  const titles: Record<FlagKind, string> = {
    armsCrossed: `Arms crossed for ${length}`,
    sway: `Swayed side to side for ${length}`,
    lookAway: `Looked away for ${length}`,
    lookDown: `Looked down for ${length}`,
    faceTouch: "Touched your face",
    handHidden: `Hand out of sight for ${length}`,
    stiff: `No gestures for ${length}`,
    openGestures: `Open, active gestures for ${length}`,
    steadyFacing: `Faced your audience for ${length}`,
    planted: `Steady, planted stance for ${length}`,
  };
  return titles[flag.kind];
}

// Used when Claude's part fails or skips a flag. Short and general, never about looks.
export const FALLBACK_NOTE: Record<FlagKind, { why: string; fix: string }> = {
  armsCrossed: { why: "Crossed arms can read as closed off and hide your gestures.", fix: "Let your hands rest at your sides or in front of you between points." },
  sway: { why: "Swaying pulls the audience's eyes away from your words.", fix: "Plant your feet about hip-width apart and move only when you change ideas." },
  lookAway: { why: "Looking away for long stretches loses your connection with the audience.", fix: "Pick a spot near the camera and come back to it at the end of each sentence." },
  lookDown: { why: "Looking down for long stretches hides your face and voice.", fix: "Glance at your notes, then look up before you start speaking again." },
  faceTouch: { why: "Touching your face can look nervous and blocks your voice.", fix: "Rest that hand at your side and use it for a gesture on your next point." },
  handHidden: { why: "A hidden hand takes away a gesture and can look tense.", fix: "Keep both hands where the audience can see them." },
  stiff: { why: "Without gestures, a speech can look stiff.", fix: "Use one open-hand gesture to mark each main point." },
  // good moments: "fix" is what to keep doing
  openGestures: { why: "Your hands moved with your words, which makes your points easier to follow.", fix: "Keep using open-hand gestures like these on your main points." },
  steadyFacing: { why: "Facing your audience this long builds trust and keeps them with you.", fix: "Keep coming back to your audience like this, even when you check notes." },
  planted: { why: "A steady stance makes you look calm and confident.", fix: "Keep your feet planted like this and move only when you change ideas." },
};

export function formatTime(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
