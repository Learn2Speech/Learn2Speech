// The No-um game (/no-um): talk as long as you can; the run ends at the first filler word. Pure rules, so tests can
// check them. The page (components/game/no-um-game.tsx) feeds in what the browser's speech recognition heard and
// the clock; nothing here listens, records or saves.
//
// Rules:
// - Filler words are exactly the app's list (lib/metrics/fillers.ts). "like" and "so" are not on it.
// - The browser rewrites its guesses while you talk, so only a CONFIRMED (final) result can end a run for a filler.
//   The score still stops where the filler was first heard.
// - Saying nothing can't win: the run ends after SILENCE_MS with no new words, or when fewer than MIN_WORDS new
//   words arrived in the last RATE_WINDOW_MS. A word repeated back to back ("go go go") counts once.
import { countFillers } from "@/lib/live-fillers/count-fillers";
import { FILLER_WORDS } from "@/lib/metrics/fillers";

export const SILENCE_MS = 3_000;
export const RATE_WINDOW_MS = 10_000;
export const MIN_WORDS = 10;
export const NO_WORDS_MS = 8_000; // how long we wait for the first word before giving up

// filler: said one. silence: stopped talking. slow: too few words. stopped: pressed Stop.
export type EndReason = "filler" | "silence" | "slow" | "stopped" | "nothing";
export type Ending = { reason: EndReason; word?: string; seconds: number };

export type Run = {
  openedAt: number; // the microphone started listening
  startedAt: number | null; // the first word was heard: the clock starts here
  lastWordAt: number;
  wordTimes: number[]; // one time per new word, only the last RATE_WINDOW_MS
  session: number; // browsers stop and restart recognition; each restart has its own results
  heard: number; // real words in the current session's results
  suspect: { word: string; at: number } | null; // a filler in a guess that isn't confirmed yet
  end: Ending | null;
};

export type Phrase = { text: string; final: boolean };

export function newRun(now: number): Run {
  return { openedAt: now, startedAt: null, lastWordAt: now, wordTimes: [], session: 0, heard: 0, suspect: null, end: null };
}

const tokens = (text: string) => text.toLowerCase().split(/\s+/).map((w) => w.replace(/[^\p{L}\p{N}']/gu, "")).filter(Boolean);

// words that aren't fillers, with back-to-back repeats counted once
export function realWords(text: string): number {
  const words = tokens(text).filter((w) => !FILLER_WORDS.includes(w));
  return words.filter((w, i) => w !== words[i - 1]).length;
}

const firstFiller = (text: string) => Object.keys(countFillers(text))[0];

// whole seconds from the first word to `at`
const secondsAt = (run: Run, at: number) => (run.startedAt === null ? 0 : Math.max(0, Math.floor((at - run.startedAt) / 1000)));

const over = (run: Run, reason: EndReason, at: number, word?: string): Run => ({ ...run, end: { reason, word, seconds: secondsAt(run, at) } });

// phrases: everything the current recognition session has heard so far, confirmed or not
export function hear(run: Run, session: number, phrases: Phrase[], now: number): Run {
  if (run.end) return run;
  const all = phrases.map((p) => p.text).join(" ");
  const real = realWords(all);
  const added = Math.max(0, real - (session === run.session ? run.heard : 0));
  const startedAt = run.startedAt ?? (tokens(all).length > 0 ? now : null);
  const guess = firstFiller(phrases.filter((p) => !p.final).map((p) => p.text).join(" "));
  const next: Run = {
    ...run,
    session,
    heard: real,
    startedAt,
    lastWordAt: added > 0 || run.startedAt === null ? now : run.lastWordAt,
    wordTimes: [...run.wordTimes.filter((t) => now - t < RATE_WINDOW_MS), ...Array<number>(added).fill(now)],
    // a guess that loses its filler is forgotten; one that keeps it keeps the time it was first heard
    suspect: guess ? { word: guess, at: run.suspect?.at ?? now } : null,
  };
  const said = phrases.filter((p) => p.final).map((p) => firstFiller(p.text)).find(Boolean);
  if (said) return over(next, "filler", run.suspect?.at ?? now, said);
  return next;
}

// checked a few times a second: has the speaker gone quiet or slowed down?
export function tick(run: Run, now: number): Run {
  if (run.end) return run;
  if (run.startedAt === null) return now - run.openedAt >= NO_WORDS_MS ? over(run, "nothing", now) : run;
  const quiet = now - run.lastWordAt > SILENCE_MS;
  const slow = now - run.startedAt >= RATE_WINDOW_MS && run.wordTimes.filter((t) => now - t < RATE_WINDOW_MS).length < MIN_WORDS;
  if (!quiet && !slow) return run;
  // an "um" still sitting in an unconfirmed guess: it never changed, so it counts
  if (run.suspect) return over(run, "filler", run.suspect.at, run.suspect.word);
  return quiet ? over(run, "silence", run.lastWordAt) : over(run, "slow", now);
}

export function stop(run: Run): Run {
  if (run.end) return run;
  return run.startedAt === null ? over(run, "nothing", run.openedAt) : over(run, "stopped", run.lastWordAt);
}

export const elapsedSeconds = (run: Run, now: number) => run.end?.seconds ?? secondsAt(run, now);

// Why it ended, in words. "As far as your browser heard" because browsers leave some ums out.
export function endingText(end: Ending): string {
  switch (end.reason) {
    case "filler": return `Your run ended on “${end.word}”.`;
    case "silence": return `Your run ended after ${SILENCE_MS / 1000} seconds with no new words.`;
    case "slow": return `Your run ended because fewer than ${MIN_WORDS} words came in ${RATE_WINDOW_MS / 1000} seconds.`;
    case "stopped": return "You stopped the run.";
    case "nothing": return "We didn't hear any words, so there's no score. Check your microphone and try again.";
  }
}

export const secondsText = (seconds: number) => `${seconds} ${seconds === 1 ? "second" : "seconds"}`;

// --- best score, kept in this browser only -----------------------------------------------------------------

export const BEST_KEY = "l2s-no-um-best";

// anything that isn't a sensible number of seconds counts as no best yet
export function readBest(raw: string | null): number {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 && n < 86_400 ? n : 0;
}

// --- share card --------------------------------------------------------------------------------------------

export function cardText(end: Ending): { headline: string; value: string; unit: string } {
  return {
    headline: end.reason === "filler" ? `Talked until the first “${end.word}”` : "No filler words, as far as my browser heard",
    value: String(end.seconds),
    unit: end.seconds === 1 ? "second" : "seconds",
  };
}
