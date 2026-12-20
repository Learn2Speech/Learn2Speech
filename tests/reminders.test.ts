// Practice reminders (lib/reminders). Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { decide, describeReminders, readReminders, readSent, reminderEmail, type Reminders } from "@/lib/reminders/reminders";
import { checkUnsubscribeToken, unsubscribeToken } from "@/lib/reminders/unsubscribe";

// Monday 21 December 2026, 15:00 UTC (when the job runs) = 9:00 in Chicago, 2:00 next day in Sydney
const MONDAY = new Date("2026-12-21T15:00:00Z");
const on = (extra: Partial<Reminders> = {}): Reminders => ({ email: true, day: 1, timeZone: "America/Chicago", speechDate: null, consentedAt: "2026-12-01T00:00:00Z", ...extra });
const none = { last: null, speech: null };

test("off, or anything odd saved, means no emails", () => {
  assert.equal(decide(readReminders(undefined), none, null, MONDAY), null);
  assert.equal(readReminders({ email: "yes", day: 1, timeZone: "America/Chicago" }).email, false);
  assert.equal(readReminders({ email: true, day: 1, timeZone: "Mars/Olympus" }).email, false); // bad time zone
  assert.equal(readReminders({ email: true, day: 9, timeZone: "UTC" }).day, 1);
  assert.equal(readReminders({ email: true, day: 1, timeZone: "UTC", speechDate: "2026-02-30" }).speechDate, null);
  assert.deepEqual(readSent({ last: "nope", speech: 5 }), none);
});

test("weekly: on their day in their time zone, only after 5 quiet days", () => {
  assert.deepEqual(decide(on(), none, null, MONDAY), { kind: "weekly", daysSince: null });
  assert.equal(decide(on({ day: 2 }), none, null, MONDAY), null);                          // Tuesday is their day
  assert.equal(decide(on({ timeZone: "Australia/Sydney" }), none, null, MONDAY), null);   // already Tuesday there
  assert.equal(decide(on(), none, "2026-12-18T20:00:00Z", MONDAY), null);                 // practiced 3 days ago
  assert.deepEqual(decide(on(), none, "2026-12-16T20:00:00Z", MONDAY), { kind: "weekly", daysSince: 5 });
});

test("at most one email in 6 days", () => {
  assert.equal(decide(on(), { last: "2026-12-16T15:00:00Z", speech: null }, null, MONDAY), null);
  assert.ok(decide(on(), { last: "2026-12-14T15:05:00Z", speech: null }, null, MONDAY)); // last Monday, a bit later: still fine
});

test("speech date: one email 2 days before (or 1 if missed), and the weekly one waits", () => {
  assert.deepEqual(decide(on({ day: 3, speechDate: "2026-12-23" }), none, "2026-12-20T10:00:00Z", MONDAY), { kind: "speech", speechDate: "2026-12-23", daysUntil: 2 });
  assert.deepEqual(decide(on({ speechDate: "2026-12-22" }), none, null, MONDAY), { kind: "speech", speechDate: "2026-12-22", daysUntil: 1 });
  assert.equal(decide(on({ speechDate: "2026-12-23" }), { last: null, speech: "2026-12-23" }, null, MONDAY), null); // already sent
  assert.equal(decide(on({ speechDate: "2026-12-26" }), none, null, MONDAY), null); // 5 days off: weekly waits for it
  assert.ok(decide(on({ speechDate: "2026-12-20" }), none, null, MONDAY));          // past: weekly as usual
});

test("emails: plain, say why they came, and always carry the unsubscribe link", () => {
  const speech = reminderEmail({ kind: "speech", speechDate: "2026-12-24", daysUntil: 2 }, "https://x.app", "https://x.app/unsubscribe?u=1&t=2");
  assert.equal(speech.subject, "Practice before Thursday's speech");
  assert.match(speech.text, /on Thursday, December 24/);
  const weekly = reminderEmail({ kind: "weekly", daysSince: 9 }, "https://x.app", "https://x.app/unsubscribe?u=1&t=2");
  assert.match(weekly.text, /9 days since your last practice run/);
  for (const e of [speech, weekly]) assert.match(e.text, /Stop these emails \(one click\): https:\/\/x\.app\/unsubscribe\?u=1&t=2/);
  assert.match(describeReminders(on({ speechDate: "2026-12-24" }), "2026-12-21"), /Mondays .* Speech on Thursday, December 24\./);
  assert.match(describeReminders(readReminders(null), "2026-12-21"), /^Off\./);
});

test("unsubscribe links only work for the person they were made for", () => {
  const secret = "a-long-test-secret-value";
  const id = "11111111-1111-1111-1111-111111111111";
  const token = unsubscribeToken(id, secret);
  assert.ok(checkUnsubscribeToken(id, token, secret));
  assert.equal(checkUnsubscribeToken("22222222-2222-2222-2222-222222222222", token, secret), false);
  assert.equal(checkUnsubscribeToken(id, token, "another-secret-value-x"), false);
  assert.equal(checkUnsubscribeToken(id, token, ""), false);
  assert.equal(checkUnsubscribeToken(id, "", secret), false);
});
