// Contact page: sorting messages into topics, the signed automatic replies, and the weekly recap.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { routeTopic, signReply, TOPICS, type Topic } from "@/lib/contact/topics";
import { feedbackRecap, type FeedbackRow } from "@/lib/contact/recap";

const SECRET = "test-secret-that-is-at-least-32-characters";
const script = readFileSync(new URL("../docs/gmail-auto-reply.gs", import.meta.url), "utf8");

test("routing: anything sensitive, unknown or about sponsoring goes to a person", () => {
  assert.equal(routeTopic("Feedback", "I would love a dark mode", "idea"), "idea");
  assert.equal(routeTopic("Sponsoring", "We love the app", "praise"), "sponsoring");
  for (const odd of [null, "made_up", "constructor", 3]) assert.equal(routeTopic("Feedback", "Nice app overall", odd), "other");
  for (const text of ["Please delete my account", "My lawyer will write to you", "I think I was hacked", "I want to kill myself", "This is a copyright problem"]) {
    assert.equal(TOPICS[routeTopic("Feedback", text, "praise")].reply, "person", text);
  }
  assert.equal(routeTopic("Report a problem", "I can't delete a recording", "bug_other"), "bug_other");
});

test("no secret, or a short one, means no automatic replies", () => {
  delete process.env.FEEDBACK_REPLY_SECRET;
  assert.equal(signReply("id", "idea", "a@b.com"), null);
  process.env.FEEDBACK_REPLY_SECRET = "short";
  assert.equal(signReply("id", "idea", "a@b.com"), null);
});

// Runs the real Gmail script against a pretend Gmail
function runScript(headers: Record<string, string>, replyTo: string, sendFails = false) {
  const sent: string[][] = [], labels = new Set<string>();
  let inbox = false;
  const thread = {
    getMessages: () => [{ getHeader: (n: string) => headers[n] ?? "", getReplyTo: () => replyTo }],
    addLabel: (l: string) => labels.add(l), removeLabel: (l: string) => labels.delete(l), moveToInbox: () => { inbox = true; },
  };
  const context = vm.createContext({
    console: { error() {} },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: () => SECRET }) },
    MailApp: { getRemainingDailyQuota: () => 50 },
    GmailApp: {
      getUserLabelByName: (n: string) => n, search: () => [thread],
      sendEmail: (...args: string[]) => { if (sendFails) throw new Error("no"); sent.push(args); },
    },
    Utilities: {
      computeHmacSha256Signature: (value: string, key: string) => createHmac("sha256", key).update(value).digest(),
      base64Encode: (b: Buffer) => b.toString("base64"),
    },
  });
  vm.runInContext(`${script}\nanswerNew();`, context);
  return { sent, labels: [...labels], inbox, templates: Object.keys(vm.runInContext("TEMPLATES", context) as object) };
}
const signed = (topic: Topic, email: string) => {
  process.env.FEEDBACK_REPLY_SECRET = SECRET;
  return { "X-L2S-Id": "abc", "X-L2S-Topic": topic, "X-L2S-Signature": signReply("abc", topic, email)! };
};

test("gmail script: one template per auto topic, sent only for a genuine signature", () => {
  const good = runScript(signed("idea", "Sam@School.org"), "Sam <sam@school.org>");
  assert.deepEqual(good.templates.sort(), Object.keys(TOPICS).filter((t) => TOPICS[t as Topic].reply === "auto").sort());
  assert.equal(good.sent.length, 1);
  assert.equal(good.sent[0][0], "sam@school.org");
  assert.match(good.sent[0][2], /idea[\s\S]*automatic reply/);
  assert.deepEqual(good.labels, ["Auto-answered"]);

  for (const bad of [
    runScript(signed("idea", "sam@school.org"), "victim@example.com"),
    runScript({ ...signed("idea", "sam@school.org"), "X-L2S-Topic": "praise" }, "sam@school.org"),
    runScript({}, "sam@school.org"),
    runScript(signed("idea", "sam@school.org"), "sam@school.org", true),
  ]) {
    assert.equal(bad.sent.length, 0);
    assert.deepEqual(bad.labels, ["Auto-answer failed"]);
    assert.equal(bad.inbox, true);
  }
});

test("recap: what the most people mention comes first, failed emails and junk are listed", () => {
  const now = new Date("2026-12-21T16:00:00Z");
  const row = (n: number, user: string, topic: string | null, extra: Partial<FeedbackRow> = {}): FeedbackRow =>
    ({ id: `0000000${n}-x`, user_id: user, topic, message: `message ${n}`, junk: false, emailed: true, created_at: "2026-12-20T00:00:00Z", ...extra });
  const { subject, text } = feedbackRecap([
    row(1, "a", "idea"), row(2, "a", "idea"), row(3, "a", "idea"),
    row(4, "a", "bug_slow", { created_at: "2026-12-01T00:00:00Z" }), row(5, "b", "bug_slow"),
    row(6, "c", "login", { emailed: false }), row(7, "d", "praise", { junk: true }), row(8, "e", null),
  ], now);
  assert.match(subject, /6 new this week/);
  assert.match(text, /REPEATING[^]*Slow: 2 people, 2 in 30 days, 1 new this week[^]*MENTIONED BY ONE PERSON[^]*Feature idea: 1 person, 3/);
  assert.match(text, /NEVER REACHED THE INBOX[^\n]*\n\n {2}- "message 6"/);
  assert.match(text, /MARKED AS JUNK[^\n]*\n\n {2}- "message 7"/);
  assert.doesNotMatch(text, /Praise/);
  assert.match(feedbackRecap([], now).text, /^0 new messages this week/);
});
