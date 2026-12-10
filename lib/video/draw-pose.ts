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

// Live readouts drawn in small type next to each part: head tilt and turn, each arm's elbow bend and how far
// it's raised from the side, torso lean, and stance width. Angles use real pixel proportions (w, h).
export type Readout = { part: BodyPart; text: string; x: number; y: number; align: "left" | "right" | "center" };
const deg = (rad: number) => Math.round((rad * 180) / Math.PI);
function angleAt(a: Seg, b: Seg, c: Seg) {
  const v1 = [a[0] - b[0], a[1] - b[1]], v2 = [c[0] - b[0], c[1] - b[1]];
  const cos = (v1[0] * v2[0] + v1[1] * v2[1]) / (Math.hypot(v1[0], v1[1]) * Math.hypot(v2[0], v2[1]) || 1);
  return Math.acos(Math.max(-1, Math.min(1, cos)));
}
export function poseReadouts(frame: number[], w: number, h: number): Readout[] {
  const pt = (i: number) => {
    const p = pointAt(frame, i);
    return p.v >= DRAW_SEEN ? ([p.x * w, p.y * h] as Seg) : null;
  };
  const out: Readout[] = [];
  const lS = pt(P.lShoulder), rS = pt(P.rShoulder), lH = pt(P.lHip), rH = pt(P.rHip);
  if (!lS || !rS) return out;
  const shoulderW = Math.hypot(lS[0] - rS[0], lS[1] - rS[1]) || 1;
  const midS: Seg = [(lS[0] + rS[0]) / 2, (lS[1] + rS[1]) / 2];
  const gap = shoulderW * 0.35;

  // head: tilt from the eye line, turn from where the nose sits between the ears
  const lEye = pt(P.lEye), rEye = pt(P.rEye), nose = pt(P.nose), lEar = pt(P.lEar), rEar = pt(P.rEar);
  const headC = lEar && rEar ? [(lEar[0] + rEar[0]) / 2, (lEar[1] + rEar[1]) / 2] : nose;
  if (headC) {
    const bits: string[] = [];
    if (lEye && rEye) {
      const a = Math.atan2(lEye[1] - rEye[1], lEye[0] - rEye[0]);
      const tilt = deg(Math.abs(a) > Math.PI / 2 ? a - Math.sign(a) * Math.PI : a);
      bits.push(`tilt ${Math.abs(tilt)}°`);
    }
    if (nose && lEar && rEar) {
      const half = Math.max(Math.abs(lEar[0] - rEar[0]) / 2, shoulderW * 0.12);
      const turn = deg(Math.asin(Math.max(-1, Math.min(1, (nose[0] - (lEar[0] + rEar[0]) / 2) / half))));
      bits.push(`turn ${Math.abs(turn)}°`);
    }
    if (bits.length) out.push({ part: "head", text: bits.join(" · "), x: headC[0] + shoulderW * 0.45, y: headC[1], align: "left" });
  }

  // arms: elbow bend (180 = straight) and raise (0 = hanging at the side)
  const down: Seg = lH && rH ? [((lH[0] + rH[0]) / 2) - midS[0], ((lH[1] + rH[1]) / 2) - midS[1]] : [0, 1];
  for (const [sh, el, wr] of [[P.lShoulder, P.lElbow, P.lWrist], [P.rShoulder, P.rElbow, P.rWrist]] as const) {
    const s = pt(sh), e = pt(el), wri = pt(wr);
    if (!s || !e) continue;
    const raise = angleAt([s[0] + down[0], s[1] + down[1]], s, e);
    const bits = [`raise ${deg(raise)}°`];
    if (wri) bits.unshift(`elbow ${deg(angleAt(s, e, wri))}°`);
    const outward = e[0] >= midS[0];
    out.push({ part: sh === P.lShoulder ? "leftArm" : "rightArm", text: bits.join(" · "), x: e[0] + (outward ? gap : -gap), y: e[1], align: outward ? "left" : "right" });
  }

  // torso lean from upright, and which way (on screen)
  if (lH && rH) {
    const midH: Seg = [(lH[0] + rH[0]) / 2, (lH[1] + rH[1]) / 2];
    const lean = deg(Math.atan2(midS[0] - midH[0], midH[1] - midS[1]));
    // inside the torso, just above the hips, so it never sits on top of an arm's numbers
    out.push({ part: "torso", text: `lean ${Math.abs(lean)}°${lean === 0 ? "" : lean > 0 ? " →" : " ←"}`, x: midH[0], y: midS[1] + (midH[1] - midS[1]) * 0.72, align: "center" });
  }

  // stance: how far apart the feet are, in shoulder widths
  const lA = pt(P.lAnkle), rA = pt(P.rAnkle);
  if (lA && rA) {
    const stance = Math.abs(lA[0] - rA[0]) / shoulderW;
    out.push({ part: "legs", text: `stance ${stance.toFixed(1)}× shoulders`, x: Math.max(lA[0], rA[0]) + gap, y: Math.min(lA[1], rA[1]), align: "left" });
  }
  return out;
}

// red: parts flagged to fix right now; green: parts in a good moment. labels: draw the live readouts.
export function drawPose(ctx: CanvasRenderingContext2D, frame: number[] | null, red: ReadonlySet<BodyPart> = new Set(), pulse = 0,
  { green = new Set<BodyPart>(), labels = false }: { green?: ReadonlySet<BodyPart>; labels?: boolean } = {}) {
  const { width: w, height: h } = ctx.canvas;
  ctx.clearRect(0, 0, w, h);
  if (!frame) return;
  const el = ctx.canvas instanceof HTMLCanvasElement ? ctx.canvas : document.documentElement;
  const line = color(el, "--pose-line", "#4FB3BC");
  const joint = color(el, "--pose-joint", "#FFFFFF");
  const flag = color(el, "--pose-flag", "#EF5350");
  const good = color(el, "--pose-good", "#66BB6A");
  const tint = (part: BodyPart) => (red.has(part) ? flag : green.has(part) ? good : line);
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
  const rank = (p: BodyPart) => (red.has(p) ? 2 : green.has(p) ? 1 : 0);
  const order = [...shapes].sort((a, b) => rank(a.part) - rank(b.part));
  for (const s of order) {
    const flagged = red.has(s.part);
    ctx.strokeStyle = tint(s.part);
    ctx.lineWidth = unit * (flagged ? 3.2 + pulse * 1.5 : green.has(s.part) ? 3 : 2);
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

  // the live numbers: small type on a dark pill, in the part's colour, beside each part
  if (labels) {
    const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
    const size = Math.round(Math.max(10.5 * dpr, Math.min(13 * dpr, unit * 4.5)));
    ctx.font = `600 ${size}px Archivo, system-ui, sans-serif`;
    ctx.textBaseline = "middle";
    const padX = size * 0.4, boxH = size * 1.45;
    for (const r of poseReadouts(frame, w, h)) {
      const textW = ctx.measureText(r.text).width;
      let x = r.align === "left" ? r.x : r.align === "center" ? r.x - textW / 2 - padX : r.x - textW - padX * 2;
      x = Math.max(2, Math.min(w - textW - padX * 2 - 2, x));
      const y = Math.max(boxH / 2 + 2, Math.min(h - boxH / 2 - 2, r.y));
      ctx.fillStyle = "rgba(0,0,0,0.62)";
      ctx.beginPath();
      ctx.roundRect(x, y - boxH / 2, textW + padX * 2, boxH, boxH / 2);
      ctx.fill();
      ctx.fillStyle = red.has(r.part) ? flag : green.has(r.part) ? good : "#FFFFFF";
      ctx.fillText(r.text, x + padX, y + 0.5);
    }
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
