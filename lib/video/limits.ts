// Every limit for video practice in one place, shared by the browser and the server.
// The server never trusts the browser's copy: it checks all of these again.

export const VIDEO_MAX_SECONDS = 5 * 60; // longest video we analyze
export const VIDEO_MIN_SECONDS = 3;
export const VIDEO_MAX_BYTES = 50 * 1024 * 1024; // the stored (shrunk) video; matches the bucket limit in migration 0014
export const VIDEO_INPUT_MAX_BYTES = 2 * 1024 * 1024 * 1024; // the file people pick, before the browser shrinks it
export const VIDEO_MAX_SIDE = 960; // longest side of the stored video, in pixels
export const VIDEO_BITRATE = 900_000; // bits per second for the stored video (about 34 MB for 5 minutes)
export const AUDIO_BITRATE = 64_000;

export const VIDEO_KEEP_DAYS = 90; // videos are deleted this long after upload; the results stay
export const VIDEO_EMAIL_WARN_DAYS = 7; // the warning email goes out this many days before
export const VIDEO_PAGE_WARN_DAYS = 14; // the results page starts showing the date this many days before

// whole days from now until a date (the results page is rendered per request, so "now" is the visit)
export function daysUntil(iso: string) {
  return Math.ceil((Date.parse(iso) - Date.now()) / 86_400_000);
}

export const VIDEO_PER_HOUR = 5;
export const VIDEO_PER_DAY = 15;
export const VIDEO_MAX_STORED = 30; // videos one account can keep at once
export const VIDEO_MAX_STORED_BYTES = 1.5 * 1024 * 1024 * 1024;

export const FRAME_MAX_COUNT = 4; // still frames sent to Claude, never stored
export const FRAME_MAX_SIDE = 512;
export const FRAME_MAX_BYTES = 150_000; // per frame, after decoding

export const POSE_MAX_TEXT = 2_500_000; // characters of body-tracking JSON the server will read
