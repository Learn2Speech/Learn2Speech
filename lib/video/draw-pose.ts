// Browser only. Draws the body outline (head, torso, arms, legs, joints and a dotted centre line) for one
// pose frame onto a canvas, and finds which body part a click landed on. Used by the analysis screen and
// the results player. Colours come from the --pose-* tokens in app/globals.css.
import { P, pointAt } from "@/lib/body/pose";
import type { BodyPart } from "@/lib/body/types";

const DRAW_SEEN = 0.35; // a little lower than the analysis threshold, so the outline doesn't flicker

type Seg = [number, number];
type Shape = { part: BodyPart; segs: Seg[][] } | { part: "head"; circle: { x: number; y: number; r: number } };

// The outline as shapes in canvas pixels; parts whose points aren't seen are left out.
export function poseShapes(frame: number[], w: number, h: number): Shape[] {
  const pt = (i: number) => {
    const p = pointAt(frame, i);
    return p.v >= DRAW_SEEN ? ([p.x * w, p.y * h] as Seg) : null;
  };
  const chain = (...idx: number[]) => {
    const out: Seg[] = [];
    for (const i of idx) { const p = pt(i); if (!p) break; out.push(p); }
    return out.length >= 2 ? out : null;
  };
  const shapes: Shape[] = [];
  const lS = pt(P.lShoulder), rS = pt(P.rShoulder), lH = pt(P.lHip), rH = pt(P.rHip);
  if (lS && rS) {
    const torso = lH && rH ? [lS, rS, rH, lH, lS] : [lS, rS];
    shapes.push({ part: "torso", segs: [torso] });
    const shoulderW = Math.hypot(lS[0] - rS[0], lS[1] - rS[1]);
    const lE = pt(P.lEar), rE = pt(P.rEar), nose = pt(P.nose);
    const c = lE && rE ? [(lE[0] + rE[0]) / 2, (lE[1] + rE[1]) / 2] : nose;
    if (c) shapes.push({ part: "head", circle: { x: c[0], y: c[1], r: Math.max(6, shoulderW * 0.3) } });
  }
  const lArm = chain(P.lShoulder, P.lElbow, P.lWrist);
  const rArm = chain(P.rShoulder, P.rElbow, P.rWrist);
  if (lArm) shapes.push({ part: "leftArm", segs: [lArm] });
  if (rArm) shapes.push({ part: "rightArm", segs: [rArm] });
  const legs = [chain(P.lHip, P.lKnee, P.lAnkle), chain(P.rHip, P.rKnee, P.rAnkle)].filter((c): c is Seg[] => c !== null);
  if (legs.length) shapes.push({ part: "legs", segs: legs });
  return shapes;
}

function color(el: Element, name: string, fallback: string) {
  return getComputedStyle(el).getPropertyValue(name).trim() || fallback;
}

// red: parts that are flagged right now. scale: 1 on a phone-size canvas, bigger lines on big ones.
export function drawPose(ctx: CanvasRenderingContext2D, frame: number[] | null, red: ReadonlySet<BodyPart> = new Set(), pulse = 0) {
  const { width: w, height: h } = ctx.canvas;
  ctx.clearRect(0, 0, w, h);
  if (!frame) return;
  const el = ctx.canvas instanceof HTMLCanvasElement ? ctx.canvas : document.documentElement;
  const line = color(el, "--pose-line", "#4FB3BC");
  const joint = color(el, "--pose-joint", "#FFFFFF");
  const flag = color(el, "--pose-flag", "#EF5350");
  const unit = Math.max(1.5, Math.min(w, h) / 220);
  const shapes = poseShapes(frame, w, h);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // dotted centre line from between the shoulders down the body
  const lS = pointAt(frame, P.lShoulder), rS = pointAt(frame, P.rShoulder);
  if (lS.v >= DRAW_SEEN && rS.v >= DRAW_SEEN) {
    const x = ((lS.x + rS.x) / 2) * w;
    ctx.save();
    ctx.setLineDash([unit * 1.2, unit * 3.5]);
    ctx.strokeStyle = joint;
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = unit;
    ctx.beginPath();
    ctx.moveTo(x, ((lS.y + rS.y) / 2) * h - unit * 10);
    ctx.lineTo(x, h);
    ctx.stroke();
    ctx.restore();
  }

  // normal parts first, flagged parts on top (thicker, red)
  const order = [...shapes].sort((a, b) => Number(red.has(a.part)) - Number(red.has(b.part)));
  for (const s of order) {
    const flagged = red.has(s.part);
    ctx.strokeStyle = flagged ? flag : line;
    ctx.lineWidth = unit * (flagged ? 3.2 + pulse * 1.5 : 2);
    ctx.beginPath();
    if ("circle" in s) {
      ctx.arc(s.circle.x, s.circle.y, s.circle.r, 0, Math.PI * 2);
    } else {
      for (const seg of s.segs) { seg.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); }
    }
    ctx.stroke();
  }

  // joints
  ctx.fillStyle = joint;
  ctx.strokeStyle = "rgba(0,0,0,0.6)";
  ctx.lineWidth = unit * 0.8;
  for (const i of [P.lShoulder, P.rShoulder, P.lElbow, P.rElbow, P.lWrist, P.rWrist, P.lHip, P.rHip, P.lKnee, P.rKnee, P.lAnkle, P.rAnkle]) {
    const p = pointAt(frame, i);
    if (p.v < DRAW_SEEN) continue;
    ctx.beginPath();
    ctx.arc(p.x * w, p.y * h, unit * 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

// Which of the given parts is under (x, y) in canvas pixels, within a finger-sized distance.
export function partAt(frame: number[], w: number, h: number, x: number, y: number, among: ReadonlySet<BodyPart>): BodyPart | null {
  const reach = Math.max(22, Math.min(w, h) / 14);
  let best: { part: BodyPart; d: number } | null = null;
  for (const s of poseShapes(frame, w, h)) {
    if (!among.has(s.part)) continue;
    let d: number;
    if ("circle" in s) {
      d = Math.max(0, Math.hypot(x - s.circle.x, y - s.circle.y) - s.circle.r);
    } else {
      d = Infinity;
      for (const seg of s.segs) {
        for (let i = 1; i < seg.length; i++) d = Math.min(d, distToSegment(x, y, seg[i - 1], seg[i]));
      }
    }
    if (d <= reach && (!best || d < best.d)) best = { part: s.part, d };
  }
  return best?.part ?? null;
}

function distToSegment(x: number, y: number, [ax, ay]: Seg, [bx, by]: Seg) {
  const dx = bx - ax, dy = by - ay;
  const len = dx * dx + dy * dy;
  const t = len ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len)) : 0;
  return Math.hypot(x - (ax + t * dx), y - (ay + t * dy));
}
