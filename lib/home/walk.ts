// The home page's sideways walk, as plain maths (components/home/sea). One number, the track's scrollLeft, decides
// everything: which stop you're at, where the rail's light is, and where the 3D camera stands.
// Each stop is wider than the screen, so its words (position: sticky) hold still while the world moves behind them.

export type Stop = { start: number; width: number }; // in px, as laid out

export const WALK_MS = 1100; // one stop to the next, never more, however far

// where the track rests at a stop: the middle of the stretch where its words are held still
export function restAt(stop: Stop, view: number): number {
  return Math.max(0, stop.start + (stop.width - view) / 2);
}

export function rests(stops: Stop[], view: number): number[] {
  const end = stops.length ? stops[stops.length - 1].start + stops[stops.length - 1].width - view : 0;
  return stops.map((s, i) => Math.round(i === 0 ? 0 : i === stops.length - 1 ? Math.max(0, end) : restAt(s, view)));
}

// 0 at the first stop, 1 at the second, 2.5 halfway between the third and the fourth
export function progressAt(left: number, at: number[]): number {
  if (at.length < 2 || left <= at[0]) return 0;
  for (let i = 1; i < at.length; i++) {
    if (left <= at[i]) return i - 1 + (left - at[i - 1]) / Math.max(1, at[i] - at[i - 1]);
  }
  return at.length - 1;
}

// letting go of a drag or a swipe: a small push in one direction is enough to go on to the next stop
export function settleAt(progress: number, from: number, count: number): number {
  const moved = progress - from;
  const next = Math.abs(moved) < 0.12 ? from : moved > 0 ? Math.ceil(progress - 0.12) : Math.floor(progress + 0.12);
  return Math.max(0, Math.min(count - 1, next));
}

// how visible a stop's words are: full while held still, gone before the next stop's words arrive
export function wordsShown(left: number, stop: Stop, view: number): number {
  const before = stop.start - left, after = left - (stop.start + stop.width - view);
  const off = Math.max(0, before, after) / Math.max(1, view);
  return Math.max(0, 1 - off * 2.2);
}

export const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
