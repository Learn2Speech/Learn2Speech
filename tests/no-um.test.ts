// The No-um game rules (lib/game/no-um.ts). Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { BEST_KEY, cardText, endingText, hear, newRun, readBest, realWords, stop, tick, type Phrase, type Run } from "@/lib/game/no-um";
import { FILLER_WORDS } from "@/lib/metrics/fillers";

const guess = (text: string): Phrase => ({ text, final: false });
const done = (text: string): Phrase => ({ text, final: true });
const words = (n: number) => Array.from({ length: n }, (_, i) => `word${i}`).join(" ");

// talks two words a second from 1s to `until`, checking the clock like the page does
function talk(until: number): { run: Run; said: number } {
  let run = newRun(0);
  let said = 0;
  for (let t = 1000; t <= until; t += 500) {
    run = tick(hear(run, 1, [guess(words(++said))], t), t);
  }
  return { run, said };
}

test("steady talking keeps the run going", () => {
  const { run } = talk(60_000);
  assert.equal(run.end, null);
  assert.equal(run.startedAt, 1000);
});

test("every filler on the app's list ends a run once it is confirmed", () => {
  for (const filler of FILLER_WORDS) {
    const { run, said } = talk(5000);
    const end = hear(run, 1, [done(`${words(said)} ${filler},`)], 6000).end;
    assert.deepEqual(end, { reason: "filler", word: filler, seconds: 5 }, filler);
  }
});

test("like, so and you know are not fillers", () => {
  const { run } = talk(5000);
  assert.equal(hear(run, 1, [done("so like you know it is like that")], 5500).end, null);
});

test("an unconfirmed filler doesn't end the run, and one the browser takes back is forgotten", () => {
  let { run } = talk(5000);
  run = hear(run, 1, [guess(`${words(9)} um`)], 5200);
  assert.equal(run.end, null);
  run = hear(run, 1, [guess(`${words(9)} umbrella`)], 5400);
  assert.equal(run.suspect, null);
  assert.equal(hear(run, 1, [done(`${words(9)} umbrella`)], 5600).end, null);
});

test("the score stops where the filler was first heard, not where it was confirmed", () => {
  const talked = talk(5000);
  const { said } = talked;
  let { run } = talked;
  run = hear(run, 1, [guess(`${words(said)} uh`)], 6100);
  run = hear(run, 1, [done(`${words(said)} uh and more`)], 9000);
  assert.equal(run.end?.seconds, 5);
});

test("a filler still in the guess when the speaker goes quiet is reported as the filler", () => {
  const talked = talk(5000);
  const { said } = talked;
  let { run } = talked;
  run = hear(run, 1, [guess(`${words(said)} um`)], 5500);
  assert.deepEqual(tick(run, 9000).end, { reason: "filler", word: "um", seconds: 4 });
});

test("more than 3 seconds with no new words ends the run, scored to the last word", () => {
  const { run } = talk(5000);
  assert.equal(tick(run, 8000).end, null);
  assert.deepEqual(tick(run, 8001).end, { reason: "silence", word: undefined, seconds: 4 });
});

test("a few words now and then is too slow", () => {
  let run = newRun(0);
  for (let i = 1; i <= 6; i++) run = tick(hear(run, 1, [guess(words(i))], i * 2000), i * 2000);
  assert.equal(run.end?.reason, "slow");
  assert.equal(run.end?.seconds, 10);
});

test("saying one word over and over counts once", () => {
  assert.equal(realWords("go go go go go now"), 2);
  let run = newRun(0);
  for (let t = 1000; t <= 12_000 && !run.end; t += 500) run = tick(hear(run, 1, [guess("go ".repeat(t / 500))], t), t);
  assert.equal(run.end?.reason, "silence");
});

test("words still count after the browser restarts recognition, and after it merges its guesses", () => {
  let { run } = talk(5000);
  run = hear(run, 2, [guess("fresh words here")], 6000); // new session, fewer words than before
  assert.equal(run.lastWordAt, 6000);
  run = hear(run, 2, [done("fresh words here"), guess("and more")], 7000);
  assert.equal(run.lastWordAt, 7000);
});

test("no words at all: no score", () => {
  const run = newRun(0);
  assert.equal(tick(run, 7999).end, null);
  assert.deepEqual(tick(run, 8000).end, { reason: "nothing", word: undefined, seconds: 0 });
  assert.equal(stop(run).end?.reason, "nothing");
});

test("stopping scores up to the last word, and a finished run never changes", () => {
  const { run } = talk(5000);
  const stopped = stop(run);
  assert.deepEqual(stopped.end, { reason: "stopped", word: undefined, seconds: 4 });
  assert.equal(hear(stopped, 1, [done("um")], 6000), stopped);
  assert.equal(tick(stopped, 60_000), stopped);
});

test("best score: only sensible whole seconds are believed", () => {
  assert.equal(BEST_KEY, "l2s-no-um-best");
  assert.equal(readBest("42"), 42);
  for (const bad of [null, "", "0", "-3", "4.5", "1e9", "abc"]) assert.equal(readBest(bad), 0, String(bad));
});

test("the card and the ending say what happened without any transcript", () => {
  assert.deepEqual(cardText({ reason: "filler", word: "um", seconds: 1 }), { headline: "Talked until the first “um”", value: "1", unit: "second" });
  assert.match(cardText({ reason: "silence", seconds: 30 }).headline, /as far as my browser heard/);
  assert.match(endingText({ reason: "silence", seconds: 3 }), /3 seconds with no new words/);
  assert.match(endingText({ reason: "slow", seconds: 12 }), /fewer than 10 words came in 10 seconds/);
});
