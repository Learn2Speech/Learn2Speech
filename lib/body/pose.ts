// The body-tracking file: where 19 body points were, about 10 times a second.
// The browser makes it with MediaPipe (lib/video/prepare-video.ts), the server checks it with poseTrackSchema
// before saving it, and the results page plays it back over the video (components/video/pose-player.tsx).
//
// Each frame is either null (nobody found) or 57 whole numbers: x, y, visibility for each point.
// x and y are 0-1000 across the video (0 = left/top), visibility is 0-100. Whole numbers keep the file small.
import { z } from "zod";
import { VIDEO_MAX_SECONDS } from "../video/limits";

// MediaPipe's 33-point body model, cut down to the points the outline and the checks use.
// MediaPipe's "left" is the person's own left, which is what we show ("your left arm").
export const MEDIAPIPE_INDEX = [0, 2, 5, 7, 8, 11, 12, 13, 14, 15, 16, 19, 20, 23, 24, 25, 26, 27, 28] as const;
export const P = {
  nose: 0, lEye: 1, rEye: 2, lEar: 3, rEar: 4,
  lShoulder: 5, rShoulder: 6, lElbow: 7, rElbow: 8, lWrist: 9, rWrist: 10, lIndex: 11, rIndex: 12,
  lHip: 13, rHip: 14, lKnee: 15, rKnee: 16, lAnkle: 17, rAnkle: 18,
} as const;
export const POINT_COUNT = MEDIAPIPE_INDEX.length;
export const VALUES_PER_FRAME = POINT_COUNT * 3;

export const POSE_FPS_MIN = 4;
export const POSE_FPS_MAX = 12;
const MAX_FRAMES = VIDEO_MAX_SECONDS * POSE_FPS_MAX + 10;

export type PoseFrame = number[] | null;
export type PoseTrack = {
  v: 1;
  fps: number; // frames per second of tracking (frame i is at i * 1000 / fps ms)
  w: number; // the stored video's size in pixels, so distances can be measured in real proportions
  h: number;
  durationMs: number;
  frames: PoseFrame[];
};

export type Point = { x: number; y: number; v: number }; // x, y from 0 to 1; v (visibility) from 0 to 1

// The server's check. .strict() refuses any extra field; every number must be a whole number in range;
// the number of frames must fit the length and frame rate, so nobody can send a huge or made-up file.
export const poseTrackSchema = z.object({
  v: z.literal(1),
  fps: z.number().int().min(POSE_FPS_MIN).max(POSE_FPS_MAX),
  w: z.number().int().min(16).max(4096),
  h: z.number().int().min(16).max(4096),
  durationMs: z.number().int().min(1000).max((VIDEO_MAX_SECONDS + 5) * 1000),
  frames: z.array(z.union([z.null(), z.array(z.number().int().min(0).max(1000)).length(VALUES_PER_FRAME)])).max(MAX_FRAMES),
}).strict().refine(
  (t) => {
    const expected = Math.floor((t.durationMs / 1000) * t.fps);
    return t.frames.length <= expected + 3 && t.frames.length >= Math.max(1, expected - 3);
  },
  { message: "frame count doesn't match the length" },
);

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

// One MediaPipe result (33 points) -> our 57 numbers
export function encodeLandmarks(landmarks: { x: number; y: number; visibility?: number }[]): number[] {
  const out: number[] = [];
  for (const index of MEDIAPIPE_INDEX) {
    const p = landmarks[index];
    const inside = p.x >= -0.05 && p.x <= 1.05 && p.y >= -0.05 && p.y <= 1.05;
    out.push(
      Math.round(clamp(p.x, 0, 1) * 1000),
      Math.round(clamp(p.y, 0, 1) * 1000),
      // a point outside the picture is a guess, so it counts as not seen
      inside ? Math.round(clamp(p.visibility ?? 0, 0, 1) * 100) : 0,
    );
  }
  return out;
}

export function pointAt(frame: number[], i: number): Point {
  return { x: frame[i * 3] / 1000, y: frame[i * 3 + 1] / 1000, v: frame[i * 3 + 2] / 100 };
}

export function frameTime(track: Pick<PoseTrack, "fps">, i: number) {
  return Math.round((i * 1000) / track.fps);
}

// The pose at any moment, blended between the two nearest tracking frames so the outline moves smoothly.
export function frameAt(track: PoseTrack, ms: number): number[] | null {
  const pos = (ms / 1000) * track.fps;
  const i = Math.floor(pos);
  const a = track.frames[i];
  const b = track.frames[i + 1];
  if (!a) return b && pos - i > 0.5 ? b : null;
  if (!b) return a;
  const t = pos - i;
  return a.map((value, k) => Math.round(value + (b[k] - value) * t));
}
