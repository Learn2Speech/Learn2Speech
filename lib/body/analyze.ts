// Body-language checks, done in code so they're the same every time (Claude never decides a flag).
// Runs on the server for the saved results, and in the browser only to pick which still frames to send.
//
// Everything is measured relative to the speaker's own shoulder width, so it works whether they stand
// close to the camera or far away. Thresholds are first guesses; tune them with real practice videos.
import { P, frameTime, pointAt, type Point, type PoseTrack } from "./pose";
import type { BodyAnalysis, BodyFlag, BodyMetrics, BodyPart, FlagKind } from "./types";

// Flags shown to users. handHidden and stiff are measured but stay off until they're tuned on real videos.
export const ENABLED_FLAGS: ReadonlySet<FlagKind> = new Set(["armsCrossed", "sway", "lookAway", "lookDown", "faceTouch"]);
export const MAX_FLAGS = 8;
const MAX_PER_KIND = 2;

const SEEN = 0.5; // visibility needed to trust a point
const MIN_MS: Record<FlagKind, number> = {
  armsCrossed: 2000, lookAway: 3000, lookDown: 3000, faceTouch: 400, handHidden: 3000, stiff: 20000, sway: 0,
};
const MERGE_GAP_MS = 1500; // two episodes this close together count as one

type Px = { x: number; y: number };
type Frame = { t: number; pts: Point[] | null };

const median = (values: number[]) => {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
};

export function analyzeBody(track: PoseTrack): BodyAnalysis {
  const frames: Frame[] = track.frames.map((f, i) => ({
    t: frameTime(track, i),
    pts: f ? Array.from({ length: f.length / 3 }, (_, k) => pointAt(f, k)) : null,
  }));
  // to pixels, so left-right and up-down distances compare fairly on any video shape
  const px = (p: Point): Px => ({ x: p.x * track.w, y: p.y * track.h });
  const dist = (a: Point, b: Point) => Math.hypot(px(a).x - px(b).x, px(a).y - px(b).y);
  const seen = (p: Point | undefined) => !!p && p.v >= SEEN;
  const stepMs = 1000 / track.fps;

  // the speaker's size on screen: median shoulder width over the whole video
  const withShoulders = frames.filter((f) => f.pts && seen(f.pts[P.lShoulder]) && seen(f.pts[P.rShoulder]));
  const S = median(withShoulders.map((f) => dist(f.pts![P.lShoulder], f.pts![P.rShoulder])));
  const personPct = frames.length ? Math.round((withShoulders.length / frames.length) * 100) : 0;
  const empty: BodyMetrics = { facingPct: null, gesturesPerMin: null, handsVisiblePct: null, swayCount: 0, legsInView: false, personPct };
  if (S < 8 || withShoulders.length < track.fps * 2) return { metrics: empty, flags: [] };

  const legsSeen = withShoulders.filter((f) => seen(f.pts![P.lKnee]) || seen(f.pts![P.rKnee])).length;
  const legsInView = legsSeen / withShoulders.length >= 0.6;

  // --- per-frame states ---------------------------------------------------------------------------
  const head: ("facing" | "away" | "down" | null)[] = [];
  const crossed: boolean[] = [];
  const touch: { left: boolean; right: boolean }[] = [];
  const hidden: { left: boolean; right: boolean }[] = [];
  const centerX: (number | null)[] = [];
  let handFrames = 0;
  let handSeen = 0;

  for (const f of frames) {
    const p = f.pts;
    const hasBody = !!p && seen(p[P.lShoulder]) && seen(p[P.rShoulder]);
    if (!p || !hasBody) {
      head.push(null); crossed.push(false); touch.push({ left: false, right: false });
      hidden.push({ left: false, right: false }); centerX.push(null);
      continue;
    }
    const lS = px(p[P.lShoulder]);
    const rS = px(p[P.rShoulder]);
    const midX = (lS.x + rS.x) / 2;
    const shoulderY = (lS.y + rS.y) / 2;

    // Head: which way the nose points compared with the ears (or eyes when an ear is hidden).
    let state: "facing" | "away" | "down" | null = null;
    if (seen(p[P.nose])) {
      const nose = px(p[P.nose]);
      const lE = p[P.lEar], rE = p[P.rEar];
      let yaw: number;
      let earY: number;
      if (seen(lE) && seen(rE)) {
        const a = px(lE), b = px(rE);
        yaw = (nose.x - (a.x + b.x) / 2) / Math.max(Math.abs(a.x - b.x), 0.25 * S);
        earY = (a.y + b.y) / 2;
      } else if (seen(lE) || seen(rE)) {
        yaw = 1; // only one ear showing: the head is turned well to the side
        earY = px(seen(lE) ? lE : rE).y;
      } else {
        const a = px(p[P.lEye]), b = px(p[P.rEye]);
        yaw = (nose.x - (a.x + b.x) / 2) / Math.max(Math.abs(a.x - b.x) * 2, 0.2 * S);
        earY = (a.y + b.y) / 2;
      }
      const pitch = (nose.y - earY) / S; // nose dropping well below the ears = looking down
      state = Math.abs(yaw) >= 0.45 ? "away" : pitch >= 0.3 ? "down" : "facing";
    } else {
      state = "away"; // shoulders but no face: turned away
    }
    head.push(state);

    // Arms crossed: each wrist past the middle, onto the other side of the body, at chest to waist height.
    const lW = p[P.lWrist], rW = p[P.rWrist];
    const side = Math.sign(lS.x - midX) || 1; // which way "the speaker's left" is on screen
    const hipY = seen(p[P.lHip]) && seen(p[P.rHip]) ? (px(p[P.lHip]).y + px(p[P.rHip]).y) / 2 : shoulderY + 2.2 * S;
    const inBand = (w: Px) => w.y > shoulderY - 0.2 * S && w.y < hipY;
    crossed.push(seen(lW) && seen(rW)
      && (px(lW).x - midX) * side < -0.18 * S && (px(rW).x - midX) * -side < -0.18 * S
      && inBand(px(lW)) && inBand(px(rW)));

    // Face touch: a fingertip (or the wrist) right by the nose.
    const near = (hand: Point | undefined, wrist: Point | undefined) =>
      seen(p[P.nose]) && ((seen(hand) && dist(hand!, p[P.nose]) < 0.55 * S) || (seen(wrist) && dist(wrist!, p[P.nose]) < 0.45 * S));
    touch.push({ left: near(p[P.lIndex], lW), right: near(p[P.rIndex], rW) });

    // Hand hidden (measured, flag off for now): the elbow is clear but the wrist isn't.
    hidden.push({ left: seen(p[P.lElbow]) && !seen(lW) && (lW?.v ?? 0) < 0.3, right: seen(p[P.rElbow]) && !seen(rW) && (rW?.v ?? 0) < 0.3 });
    handFrames += 2;
    handSeen += (seen(lW) ? 1 : 0) + (seen(rW) ? 1 : 0);

    // Body centre for sway: the hips if seen, otherwise the shoulders
    centerX.push(seen(p[P.lHip]) && seen(p[P.rHip]) ? (px(p[P.lHip]).x + px(p[P.rHip]).x) / 2 : midX);
  }

  // --- episodes: runs of frames where something is true ---------------------------------------------
  type Episode = { kind: FlagKind; startMs: number; endMs: number; side?: "left" | "right" };
  const episodes: Episode[] = [];
  function runs(values: boolean[], kind: FlagKind, extra: Partial<Episode> = {}) {
    let start = -1;
    // a one-frame blip in the middle of an episode doesn't end it
    const at = (i: number) => values[i] || (i > 0 && i < values.length - 1 && values[i - 1] && values[i + 1]);
    for (let i = 0; i <= values.length; i++) {
      if (i < values.length && at(i)) { if (start < 0) start = i; continue; }
      if (start >= 0) {
        const startMs = frames[start].t;
        const endMs = frames[i - 1].t + stepMs;
        if (endMs - startMs >= MIN_MS[kind]) episodes.push({ kind, startMs, endMs, ...extra });
        start = -1;
      }
    }
  }
  runs(head.map((h) => h === "away"), "lookAway");
  runs(head.map((h) => h === "down"), "lookDown");
  runs(crossed, "armsCrossed");
  runs(touch.map((t) => t.left), "faceTouch", { side: "left" });
  runs(touch.map((t) => t.right), "faceTouch", { side: "right" });
  runs(hidden.map((h) => h.left), "handHidden", { side: "left" });
  runs(hidden.map((h) => h.right), "handHidden", { side: "right" });

  // Sway: the body centre swinging side to side. Smooth it over about half a second, then count swings
  // of at least 6% of shoulder width (and under 60%, which would be walking, not swaying).
  const win = Math.max(1, Math.round(track.fps * 0.3));
  const smooth = centerX.map((_, i) => {
    let sum = 0, n = 0;
    for (let k = i - win; k <= i + win; k++) { const v = centerX[k]; if (v !== null && v !== undefined) { sum += v; n++; } }
    return n ? sum / n : null;
  });
  const swings: number[] = []; // times of each turnaround
  let extreme: { x: number; t: number } | null = null;
  let dir = 0;
  for (let i = 0; i < smooth.length; i++) {
    const x = smooth[i];
    if (x === null) { extreme = null; dir = 0; continue; }
    if (!extreme) { extreme = { x, t: frames[i].t }; continue; }
    const move = x - extreme.x;
    if (dir === 0) { if (Math.abs(move) >= 0.06 * S) { dir = Math.sign(move); extreme = { x, t: frames[i].t }; } continue; }
    if (Math.sign(move) === dir) { extreme = { x, t: frames[i].t }; continue; }
    if (Math.abs(move) >= 0.06 * S && Math.abs(move) <= 0.6 * S) {
      swings.push(extreme.t); dir = -dir; extreme = { x, t: frames[i].t };
    } else if (Math.abs(move) > 0.6 * S) {
      swings.push(-1); dir = -dir; extreme = { x, t: frames[i].t }; // a big step breaks a sway run
    }
  }
  let run: number[] = [];
  let swayCount = 0;
  const closeRun = () => {
    if (run.length >= 3) { episodes.push({ kind: "sway", startMs: run[0], endMs: run[run.length - 1] + 500 }); swayCount++; }
    run = [];
  };
  for (const t of swings) {
    if (t < 0 || (run.length && t - run[run.length - 1] > 2500)) closeRun();
    if (t >= 0) run.push(t);
  }
  closeRun();

  // Gestures: a wrist moving faster than 1.5 shoulder-widths a second, at most one count per 0.7 s per hand.
  let gestures = 0;
  for (const wristIndex of [P.lWrist, P.rWrist]) {
    let lastAt = -Infinity;
    for (let i = 1; i < frames.length; i++) {
      const a = frames[i - 1].pts?.[wristIndex], b = frames[i].pts?.[wristIndex];
      if (!seen(a) || !seen(b)) continue;
      const speed = dist(a!, b!) / S / (stepMs / 1000);
      if (speed > 1.5 && frames[i].t - lastAt > 700) { gestures++; lastAt = frames[i].t; }
    }
  }
  const bodyMinutes = (withShoulders.length * stepMs) / 60000;

  const facingFrames = head.filter((h) => h !== null);
  const metrics: BodyMetrics = {
    facingPct: facingFrames.length >= track.fps * 2 ? Math.round((facingFrames.filter((h) => h === "facing").length / facingFrames.length) * 100) : null,
    gesturesPerMin: handSeen >= track.fps * 4 && bodyMinutes > 0 ? Math.round((gestures / bodyMinutes) * 10) / 10 : null,
    handsVisiblePct: handFrames ? Math.round((handSeen / handFrames) * 100) : null,
    swayCount,
    legsInView,
    personPct,
  };

  return { metrics, flags: pickFlags(episodes, legsInView) };
}

function partsFor(kind: FlagKind, side: "left" | "right" | undefined, legsInView: boolean): BodyPart[] {
  const arm: BodyPart = side === "left" ? "leftArm" : "rightArm";
  switch (kind) {
    case "armsCrossed": return ["leftArm", "rightArm"];
    case "sway": return legsInView ? ["torso", "legs"] : ["torso"];
    case "lookAway":
    case "lookDown": return ["head"];
    case "faceTouch": return [arm, "head"];
    case "handHidden": return [arm];
    case "stiff": return ["leftArm", "rightArm"];
  }
}

// Merge close episodes, keep the longest two of each kind as stops (the rest count as repeats),
// keep at most 8 overall, then put them in time order.
function pickFlags(all: { kind: FlagKind; startMs: number; endMs: number; side?: "left" | "right" }[], legsInView: boolean): BodyFlag[] {
  const groups = new Map<string, typeof all>();
  for (const e of all) {
    if (!ENABLED_FLAGS.has(e.kind)) continue;
    const key = `${e.kind}:${e.side ?? ""}`;
    const list = groups.get(key) ?? [];
    list.push(e);
    groups.set(key, list);
  }
  const picked: BodyFlag[] = [];
  const byKind = new Map<FlagKind, BodyFlag[]>();
  for (const list of groups.values()) {
    list.sort((a, b) => a.startMs - b.startMs);
    const merged: typeof all = [];
    for (const e of list) {
      const last = merged[merged.length - 1];
      if (last && e.startMs - last.endMs < MERGE_GAP_MS) last.endMs = Math.max(last.endMs, e.endMs);
      else merged.push({ ...e });
    }
    for (const e of merged) {
      const flag: BodyFlag = {
        id: `${e.kind}${e.side ? `-${e.side}` : ""}-${e.startMs}`,
        kind: e.kind, parts: partsFor(e.kind, e.side, legsInView),
        startMs: e.startMs, endMs: e.endMs, repeats: 0, ...(e.side ? { side: e.side } : {}),
      };
      byKind.set(e.kind, [...(byKind.get(e.kind) ?? []), flag]);
    }
  }
  for (const list of byKind.values()) {
    list.sort((a, b) => (b.endMs - b.startMs) - (a.endMs - a.startMs));
    for (const flag of list.slice(0, MAX_PER_KIND)) picked.push({ ...flag, repeats: list.length });
  }
  return picked
    .sort((a, b) => (b.endMs - b.startMs) - (a.endMs - a.startMs))
    .slice(0, MAX_FLAGS)
    .sort((a, b) => a.startMs - b.startMs);
}

// Up to `count` moments worth showing Claude: the middle of each flag (longest first), else spread out.
export function pickFrameTimes(analysis: BodyAnalysis, durationMs: number, count: number): number[] {
  const fromFlags = [...analysis.flags]
    .sort((a, b) => (b.endMs - b.startMs) - (a.endMs - a.startMs))
    .map((f) => Math.round((f.startMs + f.endMs) / 2));
  const spread = [0.25, 0.5, 0.75].map((r) => Math.round(durationMs * r));
  const times: number[] = [];
  for (const t of [...fromFlags, ...spread]) {
    if (times.length >= count) break;
    if (times.every((u) => Math.abs(u - t) > 1500)) times.push(t);
  }
  return times.sort((a, b) => a - b);
}
