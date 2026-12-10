// Tests for video body language: the flag rules (lib/body/analyze.ts), the tracking-file check
// (lib/body/pose.ts) and the server's byte and frame checks (lib/video/server-checks.ts).
// Uses made-up body positions, so it proves the logic, not how well real videos are tracked.
// Run: npm run test:body
import { test } from "node:test";
import assert from "node:assert/strict";
import { analyzeBody } from "../lib/body/analyze";
import { MEDIAPIPE_INDEX, P, poseTrackSchema, type PoseTrack } from "../lib/body/pose";
import { mp4DurationMs, parseFrames } from "../lib/video/server-checks";
import { pickSpeaker } from "../lib/body/pick-speaker";

type XY = [number, number];
// A person facing the camera in a 960x540 video. Their left shoulder is on the right of the picture.
const STANDING: Record<keyof typeof P, XY> = {
  nose: [0.5, 0.2], lEye: [0.52, 0.18], rEye: [0.48, 0.18], lEar: [0.55, 0.19], rEar: [0.45, 0.19],
  lShoulder: [0.6, 0.3], rShoulder: [0.4, 0.3], lElbow: [0.63, 0.42], rElbow: [0.37, 0.42],
  lWrist: [0.62, 0.53], rWrist: [0.38, 0.53], lIndex: [0.62, 0.56], rIndex: [0.38, 0.56],
  lHip: [0.56, 0.55], rHip: [0.44, 0.55], lKnee: [0.56, 0.72], rKnee: [0.44, 0.72], lAnkle: [0.56, 0.9], rAnkle: [0.44, 0.9],
};

function track(seconds: number, change: (t: number, pts: Record<keyof typeof P, XY>) => void = () => {}): PoseTrack {
  const fps = 10;
  const frames = Array.from({ length: seconds * fps }, (_, i) => {
    const pts = structuredClone(STANDING);
    change(i / fps, pts);
    const out: number[] = [];
    for (const key of Object.keys(P) as (keyof typeof P)[]) out.push(Math.round(pts[key][0] * 1000), Math.round(pts[key][1] * 1000), 99);
    return out;
  });
  return { v: 1, fps, w: 960, h: 540, durationMs: seconds * 1000, frames };
}

const toFix = (flags: { tone?: string }[]) => flags.filter((f) => f.tone !== "good");

test("a still, facing speaker gets nothing to fix, and good moments for facing and stance", () => {
  const { metrics, flags } = analyzeBody(track(20));
  assert.equal(toFix(flags).length, 0);
  assert.deepEqual(flags.map((f) => f.kind).sort(), ["planted", "steadyFacing"]);
  assert.ok(flags.every((f) => f.tone === "good"));
  assert.equal(metrics.facingPct, 100);
  assert.equal(metrics.legsInView, true);
});

test("crossed arms for 4 seconds are flagged on both arms", () => {
  const { flags } = analyzeBody(track(20, (t, p) => {
    if (t >= 5 && t < 9) { p.lWrist = [0.44, 0.45]; p.rWrist = [0.56, 0.45]; }
  }));
  const crossed = flags.filter((f) => f.kind === "armsCrossed");
  assert.equal(crossed.length, 1);
  assert.deepEqual(crossed[0].parts, ["leftArm", "rightArm"]);
  assert.ok(Math.abs(crossed[0].startMs - 5000) <= 200 && Math.abs(crossed[0].endMs - 9000) <= 200);
});

test("crossed arms for only 1 second are not flagged", () => {
  const { flags } = analyzeBody(track(20, (t, p) => {
    if (t >= 5 && t < 6) { p.lWrist = [0.44, 0.45]; p.rWrist = [0.56, 0.45]; }
  }));
  assert.equal(flags.filter((f) => f.kind === "armsCrossed").length, 0);
});

test("turning the head away for 4 seconds is flagged on the head and lowers facing time", () => {
  const { flags, metrics } = analyzeBody(track(20, (t, p) => { if (t >= 10 && t < 14) p.nose = [0.55, 0.2]; }));
  const away = flags.filter((f) => f.kind === "lookAway");
  assert.equal(away.length, 1);
  assert.deepEqual(away[0].parts, ["head"]);
  assert.equal(metrics.facingPct, 80);
});

test("looking down at notes for 4 seconds is flagged", () => {
  const { flags } = analyzeBody(track(20, (t, p) => { if (t >= 2 && t < 6) p.nose = [0.5, 0.32]; }));
  assert.equal(flags.filter((f) => f.kind === "lookDown").length, 1);
});

test("swaying side to side is flagged on the torso and legs", () => {
  const { flags, metrics } = analyzeBody(track(20, (t, p) => {
    if (t < 10) {
      const dx = 0.03 * Math.sin(t * Math.PI); // a full sway every 2 seconds
      for (const k of Object.keys(p) as (keyof typeof P)[]) p[k] = [p[k][0] + dx, p[k][1]];
    }
  }));
  assert.equal(metrics.swayCount, 1);
  const sway = flags.find((f) => f.kind === "sway");
  assert.ok(sway);
  assert.deepEqual(sway.parts, ["torso", "legs"]);
});

test("touching the face is flagged on that arm and the head", () => {
  const { flags } = analyzeBody(track(20, (t, p) => { if (t >= 15 && t < 16) { p.rIndex = [0.5, 0.22]; p.rWrist = [0.49, 0.28]; } }));
  const touch = flags.find((f) => f.kind === "faceTouch");
  assert.ok(touch);
  assert.equal(touch.side, "right");
  assert.deepEqual(touch.parts, ["rightArm", "head"]);
});

test("legs out of view: no leg parts, and stance isn't judged", () => {
  const t = track(20, (time, p) => {
    const dx = time < 10 ? 0.03 * Math.sin(time * Math.PI) : 0;
    for (const k of Object.keys(p) as (keyof typeof P)[]) p[k] = [p[k][0] + dx, p[k][1]];
  });
  // knees and ankles not seen (filmed from the waist up)
  for (const f of t.frames) if (f) for (const k of [P.lKnee, P.rKnee, P.lAnkle, P.rAnkle]) f[k * 3 + 2] = 0;
  const { metrics, flags } = analyzeBody(t);
  assert.equal(metrics.legsInView, false);
  assert.deepEqual(flags.find((f) => f.kind === "sway")?.parts, ["torso"]);
});

test("nobody in the video: no flags and nothing measured", () => {
  const empty: PoseTrack = { v: 1, fps: 10, w: 960, h: 540, durationMs: 10000, frames: Array(100).fill(null) };
  const { metrics, flags } = analyzeBody(empty);
  assert.equal(flags.length, 0);
  assert.equal(metrics.facingPct, null);
  assert.equal(metrics.personPct, 0);
});

test("never more than 8 flags, and at most 2 stops per kind with the rest counted", () => {
  const { flags } = analyzeBody(track(120, (t, p) => {
    // crossed arms for 3 seconds every 10 seconds: 12 times
    if (t % 10 < 3) { p.lWrist = [0.44, 0.45]; p.rWrist = [0.56, 0.45]; }
  }));
  const crossed = flags.filter((f) => f.kind === "armsCrossed");
  assert.equal(crossed.length, 2);
  assert.equal(crossed[0].repeats, 12);
  assert.ok(flags.length <= 8);
});

test("the tracking-file check accepts a good file and refuses tampered ones", () => {
  const good = track(10);
  assert.equal(poseTrackSchema.safeParse(good).success, true);
  assert.equal(poseTrackSchema.safeParse({ ...good, extra: 1 }).success, false, "extra fields");
  assert.equal(poseTrackSchema.safeParse({ ...good, fps: 60 }).success, false, "frame rate out of range");
  assert.equal(poseTrackSchema.safeParse({ ...good, frames: good.frames.slice(0, 20) }).success, false, "too few frames for the length");
  assert.equal(poseTrackSchema.safeParse({ ...good, durationMs: 60 * 60 * 1000 }).success, false, "an hour long");
  const bad = structuredClone(good);
  bad.frames[3]![0] = 5000;
  assert.equal(poseTrackSchema.safeParse(bad).success, false, "a number out of range");
  const short = structuredClone(good);
  short.frames[3] = [1, 2, 3];
  assert.equal(poseTrackSchema.safeParse(short).success, false, "a frame with the wrong number of values");
  assert.equal(MEDIAPIPE_INDEX.length * 3, good.frames[0]!.length);
});

function box(type: string, body: Uint8Array) {
  const out = new Uint8Array(8 + body.length);
  new DataView(out.buffer).setUint32(0, out.length);
  out.set([...type].map((c) => c.charCodeAt(0)), 4);
  out.set(body, 8);
  return out;
}
const join = (...parts: Uint8Array[]) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; };
function mvhd(timescale: number, duration: number) {
  const body = new Uint8Array(100);
  const v = new DataView(body.buffer);
  v.setUint32(12, timescale);
  v.setUint32(16, duration);
  return box("mvhd", body);
}

test("the MP4 check reads the real length and refuses files that aren't MP4s", () => {
  const ftyp = box("ftyp", new Uint8Array([105, 115, 111, 109, 0, 0, 2, 0]));
  assert.equal(mp4DurationMs(join(ftyp, box("moov", mvhd(1000, 125_000)))), 125_000);
  assert.equal(mp4DurationMs(join(ftyp, box("moov", mvhd(90000, 90000 * 30)))), 30_000);
  assert.equal(mp4DurationMs(join(ftyp, box("mdat", new Uint8Array(20)), box("moov", mvhd(1000, 5000)))), null, "length after the video data");
  assert.equal(mp4DurationMs(new TextEncoder().encode("MZ this is not a video at all, just some text")), null);
  assert.equal(mp4DurationMs(new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0, 0, 0, 0])), null, "WebM isn't accepted");
});

test("still frames: only small real JPEGs, at most 4", () => {
  const jpeg = `data:image/jpeg;base64,${Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]).toString("base64")}`;
  const png = `data:image/jpeg;base64,${Buffer.from([0x89, 0x50, 0x4e, 0x47]).toString("base64")}`;
  assert.deepEqual(parseFrames(undefined, 10000), []);
  assert.equal(parseFrames([{ time: 1000, data: jpeg }], 10000)?.length, 1);
  assert.equal(parseFrames([{ time: 1000, data: png }], 10000), null, "PNG bytes labelled as JPEG");
  assert.equal(parseFrames(Array(5).fill({ time: 1000, data: jpeg }), 10000), null, "too many");
  assert.equal(parseFrames([{ time: 99_000, data: jpeg }], 10000), null, "time outside the video");
  assert.equal(parseFrames([{ time: 1000, data: "data:text/html;base64,PHNjcmlwdD4=" }], 10000), null, "not an image");
  const huge = `data:image/jpeg;base64,${Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(200_000)]).toString("base64")}`;
  assert.equal(parseFrames([{ time: 1000, data: huge }], 10000), null, "too big");
});

test("a slight lean or small wobble is NOT flagged as sway", () => {
  const { flags, metrics } = analyzeBody(track(20, (t, p) => {
    const dx = 0.01 * Math.sin(t * Math.PI); // small side-to-side wobble (5% of shoulder width)
    for (const k of Object.keys(p) as (keyof typeof P)[]) p[k] = [p[k][0] + dx + (k.includes("Shoulder") ? 0.01 : 0), p[k][1]];
  }));
  assert.equal(metrics.swayCount, 0);
  assert.equal(flags.filter((f) => f.kind === "sway").length, 0);
});

test("a couple of quick shifts are not sway: it has to keep going", () => {
  const { flags } = analyzeBody(track(20, (t, p) => {
    const dx = t >= 5 && t < 7 ? 0.03 * Math.sin((t - 5) * Math.PI) : 0;
    for (const k of Object.keys(p) as (keyof typeof P)[]) p[k] = [p[k][0] + dx, p[k][1]];
  }));
  assert.equal(flags.filter((f) => f.kind === "sway").length, 0);
});

test("moving the hands on each point is a good moment", () => {
  const { flags, metrics } = analyzeBody(track(20, (t, p) => {
    // both hands lift and open every 1.2 seconds
    const up = Math.floor(t / 0.6) % 2 === 0;
    p.lWrist = up ? [0.72, 0.38] : [0.62, 0.53];
    p.rWrist = up ? [0.28, 0.38] : [0.38, 0.53];
  }));
  assert.ok((metrics.gesturesPerMin ?? 0) > 20);
  const open = flags.find((f) => f.kind === "openGestures");
  assert.ok(open);
  assert.equal(open.tone, "good");
});

// an audience member sitting in front of the camera: back to it, cut off at the bottom
const AUDIENCE: Record<keyof typeof P, XY> = {
  nose: [0.3, 0.75], lEye: [0.31, 0.74], rEye: [0.29, 0.74], lEar: [0.33, 0.75], rEar: [0.27, 0.75],
  lShoulder: [0.2, 0.85], rShoulder: [0.4, 0.85], lElbow: [0.15, 0.95], rElbow: [0.45, 0.95],
  lWrist: [0.2, 0.99], rWrist: [0.4, 0.99], lIndex: [0.2, 1], rIndex: [0.4, 1],
  lHip: [0.22, 1], rHip: [0.38, 1], lKnee: [0.22, 1], rKnee: [0.38, 1], lAnkle: [0.22, 1], rAnkle: [0.38, 1],
};
function encode(pts: Record<keyof typeof P, XY>, hide: (keyof typeof P)[] = []) {
  return (Object.keys(P) as (keyof typeof P)[]).flatMap((k) => [Math.round(pts[k][0] * 1000), Math.round(pts[k][1] * 1000), hide.includes(k) ? 10 : 95]);
}

test("the speaker is picked, not an audience member in front of the camera", () => {
  const speaker = encode(STANDING);
  // the audience member's face isn't seen (back to the camera) and their hips and legs are off the bottom
  const audience = encode(AUDIENCE, ["nose", "lEye", "rEye", "lHip", "rHip", "lKnee", "rKnee", "lAnkle", "rAnkle"]);
  const picked = pickSpeaker(Array.from({ length: 50 }, (_, i) => (i % 2 ? [audience, speaker] : [speaker, audience])));
  assert.ok(picked.every((f) => f === speaker));
});

test("when the speaker is missed in a frame, it doesn't jump to the audience member", () => {
  const speaker = encode(STANDING);
  const audience = encode(AUDIENCE, ["nose", "lEye", "rEye", "lHip", "rHip", "lKnee", "rKnee", "lAnkle", "rAnkle"]);
  const frames = Array.from({ length: 40 }, (_, i) => (i >= 20 && i < 23 ? [audience] : [speaker, audience]));
  const picked = pickSpeaker(frames);
  assert.deepEqual(picked.slice(20, 23), [null, null, null]);
  assert.equal(picked[25], speaker);
});
