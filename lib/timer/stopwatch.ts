// The /timer page's clock. Time comes from timestamps (Date.now()), never from counting ticks, so it stays right
// when a background tab slows the page down or the computer sleeps. Pure: "now" is always passed in.
export const MIN_TIMER = 30;
export const MAX_TIMER = 30 * 60;
export const TIMER_STEP = 30;
export const DEFAULT_TIMER = 120;
// common lengths, only as a starting point: they are not any league's or contest's rules
export const PRESETS = [60, 120, 180, 300, 420] as const;

export type Stopwatch = {
    startedAt: number | null; // when it was last started; null while stopped
    banked: number;           // milliseconds already run before that
};

export const STOPPED: Stopwatch = {startedAt: null, banked: 0};

export const elapsedMs = (watch: Stopwatch, now: number) =>
    watch.banked + (watch.startedAt === null ? 0 : Math.max(0, now - watch.startedAt));

export const start = (watch: Stopwatch, now: number): Stopwatch =>
    watch.startedAt === null ? {...watch, startedAt: now} : watch;

export const pause = (watch: Stopwatch, now: number): Stopwatch =>
    watch.startedAt === null ? watch : {startedAt: null, banked: elapsedMs(watch, now)};
