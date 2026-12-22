// Checks for the small rules that decide outcomes. Run with: npm test (Node's test runner; tsx reads TypeScript and "@/").
import { test } from "node:test";
import assert from "node:assert/strict";
import { isOldEnough, parseBirth } from "@/lib/age-check";
import { duplicateIds } from "@/lib/duplicates";
import { isPlainFeedback } from "@/lib/same-audio";
import { limitMessage, usageLeft } from "@/lib/limits";
import { parseFeedback } from "@/lib/feedback/anthropic";
import { compareScript } from "@/lib/script/compare-script";
import { wordsPerMin } from "@/lib/metrics/wpm";

test("age check: 13+ only, and this month's birthday counts as not yet", () => {
  const today = new Date(2026, 10, 15); // 15 Nov 2026
  assert.equal(isOldEnough(2013, 10, today), true); // turned 13 in October
  assert.equal(isOldEnough(2013, 11, today), false); // birthday this month: played safe
  assert.equal(isOldEnough(2013, 12, today), false); // turns 13 next month
  assert.equal(isOldEnough(1990, 1, today), true);
});

test("age check: the server rejects birth values that aren't a real month and year", () => {
  assert.deepEqual(parseBirth("5", "2000"), { month: 5, year: 2000 });
  assert.equal(parseBirth(0, 2000), null);
  assert.equal(parseBirth(13, 2000), null);
  assert.equal(parseBirth(5, 2.5), null);
  assert.equal(parseBirth(5, 1800), null);
  assert.equal(parseBirth(5, new Date().getFullYear() + 1), null);
  assert.equal(parseBirth(undefined, "x"), null);
});

const row = (id: string, created_at: string, status = "done", size_bytes = 100, duration_ms: number | null = 5000) =>
  ({ id, created_at, status, size_bytes, duration_ms });

test("duplicates: a later copy of the same audio is the duplicate", () => {
  const rows = [row("a", "2026-01-01"), row("b", "2026-01-02"), row("c", "2026-01-03", "done", 200)];
  assert.deepEqual([...duplicateIds(rows)], ["b"]);
});

test("duplicates: the finished copy wins over an older failed one", () => {
  const rows = [row("failed", "2026-01-01", "failed", 100, null), row("redo", "2026-01-02")];
  assert.deepEqual([...duplicateIds(rows)], ["failed"]);
});

test("duplicates: same size but a different length is a different speech", () => {
  assert.equal(duplicateIds([row("a", "2026-01-01"), row("b", "2026-01-02", "done", 100, 9000)]).size, 0);
});

const reply = JSON.stringify({ summary: "Clear and calm.", strengths: ["Good pace"], improvements: [{ area: "Fillers", tip: "Pause instead of um." }] });

test("same audio: only plain runs reuse results (no topic, script, impromptu or redo)", () => {
  const plain = { summary: "s", strengths: [], improvements: [] };
  assert.equal(isPlainFeedback(plain), true);
  assert.equal(isPlainFeedback(null), false);
  assert.equal(isPlainFeedback({ ...plain, redoOf: "x" }), false);
  assert.equal(isPlainFeedback({ ...plain, topic: { topic: "t", speechType: "informative", tips: [] } } as never), false);
});

test("Claude reply: good JSON is read, extra fields are dropped", () => {
  const feedback = parseFeedback(reply.replace("}", ', "evil": "x"}'));
  assert.equal(feedback.summary, "Clear and calm.");
  assert.equal("evil" in feedback, false);
});

test("Claude reply: text or code fences around the JSON are fine", () => {
  assert.equal(parseFeedback("Here you go:\n```json\n" + reply + "\n```").strengths[0], "Good pace");
});

test("Claude reply: missing parts or no JSON give a friendly error", () => {
  assert.throws(() => parseFeedback(JSON.stringify({ strengths: [], improvements: [] })), /garbled/);
  assert.throws(() => parseFeedback("Sorry, I can't help."), /garbled/);
});

const said = (text: string) => text.split(" ").map((w, i) => ({ text: w, start: i * 400, end: i * 400 + 300, confidence: 1 }));

test("script: skipped words are found, fillers don't count as added", () => {
  const script = "We should plant more trees in every city because they cool the streets";
  const result = compareScript(script, said("We should um plant more trees because they cool the streets"));
  assert.equal(result.scriptWords, 13);
  assert.equal(result.coverage, 77); // 10 of 13 said
  assert.deepEqual(result.added, []);
});

test("pace: under 5 seconds of speech is too short to measure", () => {
  assert.equal(wordsPerMin(said("hi there")), 0);
  assert.equal(wordsPerMin(said("one two three four five six seven eight nine ten eleven twelve thirteen fourteen")), 153);
});

test("spending limits: per person, then the whole app, with env overrides", () => {
  const env = {} as NodeJS.ProcessEnv;
  assert.equal(limitMessage({ user: 20, today: 200, month: 1500 }, env), null);
  assert.match(limitMessage({ user: 21, today: 1, month: 1 }, env)!, /Daily analysis limit/);
  assert.match(limitMessage({ user: 1, today: 201, month: 201 }, env)!, /today's free limit/);
  assert.match(limitMessage({ user: 1, today: 1, month: 1501 }, env)!, /this month/);
  assert.match(limitMessage({ user: 1, today: 1, month: 1 }, { APP_DAILY_LIMIT: "0" } as unknown as NodeJS.ProcessEnv)!, /today/);
  assert.equal(limitMessage({ user: 1, today: 250, month: 250 }, { APP_DAILY_LIMIT: "300" } as unknown as NodeJS.ProcessEnv), null);
});

test("runs left: agrees with the server's limit, and says which limit stops the next run", () => {
  const env = {} as unknown as NodeJS.ProcessEnv;
  const oldest = "2026-12-20T10:00:00.000Z";
  assert.deepEqual(usageLeft({ user: 19, today: 19, month: 19 }, oldest, env), { limit: 20, left: 1, blocked: null, nextAt: null });
  assert.deepEqual(usageLeft({ user: 20, today: 20, month: 20 }, oldest, env), { limit: 20, left: 0, blocked: "you", nextAt: "2026-12-21T10:00:00.000Z" });
  assert.equal(usageLeft({ user: 0, today: 200, month: 200 }, null, env).blocked, "app-day");
  assert.equal(usageLeft({ user: 0, today: 0, month: 1500 }, null, env).blocked, "app-month");
  // the same answer as the check that really refuses a run
  for (const used of [{ user: 19, today: 199, month: 1499 }, { user: 20, today: 5, month: 5 }, { user: 3, today: 200, month: 300 }, { user: 3, today: 9, month: 1500 }]) {
    const next = { user: used.user + 1, today: used.today + 1, month: used.month + 1 };
    assert.equal(usageLeft(used, null, env).blocked !== null, limitMessage(next, env) !== null);
  }
});

test("contact: the free junk check stops keysmash, one-word and repeated messages, lets real ones through", async () => {
  const { quickFeedbackProblem } = await import("@/lib/contact/quick-check");
  assert.notEqual(quickFeedbackProblem("hi"), null);
  assert.notEqual(quickFeedbackProblem("asdfgh jkljkl qwerty sdfsdf"), null);
  assert.notEqual(quickFeedbackProblem("good good good good good"), null);
  assert.equal(quickFeedbackProblem("The pace slider is great, but the upload button was hard to find."), null);
  assert.equal(quickFeedbackProblem("Record page crashed on my iPhone."), null);
});

test("login return: only known page names count, never built-in keys or other sites", async () => {
  const { isKnownPage } = await import("@/lib/page-names");
  assert.equal(isKnownPage("contact"), true);
  assert.equal(isKnownPage("history"), true);
  assert.equal(isKnownPage("constructor"), false);
  assert.equal(isKnownPage("//evil.com"), false);
  assert.equal(isKnownPage(""), false);
  assert.equal(isKnownPage(null), false);
});
