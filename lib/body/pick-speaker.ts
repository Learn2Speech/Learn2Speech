// Picks THE SPEAKER out of everyone the tracker found, frame by frame. A video of a real talk often has
// audience members in front of the camera (backs turned, sitting, cut off by the bottom edge); they must
// never be the person who gets analyzed.
//
// How: each person found in a frame gets a "looks like the speaker" score (face toward the camera, legs in
// view, standing, not cut off at the bottom). The speaker's usual spot is the middle of where the
// best-scoring person was across the whole video. Then we walk through the video following one person:
// in each frame, the best score minus a penalty for jumping away from where the speaker just was. Nobody
// close enough and convincing enough = no speaker in that frame (better a gap than the wrong person).
//
// Works on the 57-number frames from lib/body/pose.ts, so it's plain code that a test can check.
import { P, pointAt } from "./pose";

const SEEN = 0.5;

type Centre = { x: number; y: number };

function centreOf(frame: number[]): Centre | null {
  const lS = pointAt(frame, P.lShoulder), rS = pointAt(frame, P.rShoulder);
  const lH = pointAt(frame, P.lHip), rH = pointAt(frame, P.rHip);
  const pts = [lS, rS, lH, rH].filter((p) => p.v >= SEEN);
  if (pts.length < 2) return null;
  return { x: pts.reduce((s, p) => s + p.x, 0) / pts.length, y: pts.reduce((s, p) => s + p.y, 0) / pts.length };
}

// 0 to about 4: how much this person looks like someone standing up and giving a talk to the camera
export function speakerScore(frame: number[]): number {
  const v = (i: number) => pointAt(frame, i).v;
  const pt = (i: number) => pointAt(frame, i);
  // face toward the camera: nose and both eyes clearly seen
  const face = (v(P.nose) + v(P.lEye) + v(P.rEye)) / 3;
  // facing, not turned away: the speaker's own left shoulder shows on the right of the picture
  const frontOn = v(P.lShoulder) >= SEEN && v(P.rShoulder) >= SEEN && pt(P.lShoulder).x > pt(P.rShoulder).x ? 1 : 0;
  // legs in view, and not touching the bottom edge
  const legPts = [P.lKnee, P.rKnee, P.lAnkle, P.rAnkle].map(pt);
  const legs = legPts.reduce((s, p) => s + (p.v >= SEEN && p.y < 0.98 ? 1 : 0), 0) / 4;
  // standing: the legs are at least as long as the torso (a seated person's knees are near their hips)
  const sY = (pt(P.lShoulder).y + pt(P.rShoulder).y) / 2;
  const hY = (pt(P.lHip).y + pt(P.rHip).y) / 2;
  const aY = Math.max(pt(P.lAnkle).y, pt(P.rAnkle).y, pt(P.lKnee).y, pt(P.rKnee).y);
  const standing = v(P.lHip) >= SEEN && v(P.rHip) >= SEEN && legs >= 0.5 && aY - hY > 0.8 * (hY - sY) ? 1 : 0;
  // cut off: shoulders low in the picture and hips not seen = someone sitting in front of the camera
  const cut = sY > 0.75 && (v(P.lHip) < SEEN || v(P.rHip) < SEEN || hY > 0.95) ? 1 : 0;
  return 1.3 * face + 1.0 * legs + 0.9 * standing + 0.5 * frontOn - 1.2 * cut;
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : 0.5;
};

// candidates[i] = everyone found in frame i. Returns one frame (or null) per frame: the speaker.
export function pickSpeaker(candidates: number[][][]): (number[] | null)[] {
  const scored = candidates.map((people) =>
    people.map((f) => ({ f, score: speakerScore(f), c: centreOf(f) })).filter((p) => p.c !== null) as { f: number[]; score: number; c: Centre }[]);

  // the speaker's usual spot: where the most speaker-like person stood, over the frames where it was clear
  const anchors = scored.flatMap((people) => {
    const best = people.reduce<(typeof people)[number] | null>((a, p) => (!a || p.score > a.score ? p : a), null);
    return best && best.score >= 1.2 ? [best.c] : [];
  });
  let prev: Centre | null = anchors.length ? { x: median(anchors.map((c) => c.x)), y: median(anchors.map((c) => c.y)) } : null;

  return scored.map((people) => {
    if (!people.length) return null;
    if (!prev) {
      // nobody ever looked clearly like a speaker: fall back to the best in each frame if it's convincing
      const best = people.reduce((a, p) => (p.score > a.score ? p : a));
      return best.score >= 1 ? best.f : null;
    }
    const from = prev;
    let pick: (typeof people)[number] | null = null;
    let pickValue = -Infinity;
    for (const p of people) {
      const jump = Math.hypot(p.c.x - from.x, p.c.y - from.y);
      const value = p.score - 4 * jump;
      if (value > pickValue) { pick = p; pickValue = value; }
    }
    if (!pick) return null;
    const jump = Math.hypot(pick.c.x - from.x, pick.c.y - from.y);
    // a big jump is only believable if that person really looks like the speaker
    if (jump > 0.3 && pick.score < 2) return null;
    prev = pick.c;
    return pick.f;
  });
}
