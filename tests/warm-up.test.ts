// Pre-speech warm-up (lib/warm-up/warm-up.ts). Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { BREATH_TOTAL_MS, breathAt, STEPS } from "@/lib/warm-up/warm-up";

test("breathing: in for 4, out for 6, three times, then done", () => {
  assert.deepEqual(breathAt(0), { phase: "in", round: 1, secondsLeft: 4, progress: 0 });
  assert.equal(breathAt(3900).phase, "in");
  assert.deepEqual(breathAt(4000), { phase: "out", round: 1, secondsLeft: 6, progress: 0 });
  assert.equal((breathAt(9500) as { secondsLeft: number }).secondsLeft, 1);
  assert.deepEqual(breathAt(10_000), { phase: "in", round: 2, secondsLeft: 4, progress: 0 });
  assert.equal((breathAt(29_999) as { round: number }).round, 3);
  assert.equal(BREATH_TOTAL_MS, 30_000);
  assert.deepEqual(breathAt(30_000), { phase: "done" });
});

test("steps: 4 to 6, short, ending with a go screen, no health advice", () => {
  assert.ok(STEPS.length >= 4 && STEPS.length <= 6);
  assert.equal(STEPS.at(-1)!.id, "go");
  assert.equal(new Set(STEPS.map((s) => s.id)).size, STEPS.length);
  const words = STEPS.flatMap((s) => [s.title, s.lead, ...s.checks]).join(" ");
  assert.doesNotMatch(words, /anxi|panic|calm|nerv|stress|heart rate|doctor|medic|cure|therap/i);
  for (const s of STEPS) for (const c of s.checks) assert.ok(c.length <= 80, `too long: ${c}`);
});
