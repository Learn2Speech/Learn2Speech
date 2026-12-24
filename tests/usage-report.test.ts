// Usage warnings for the team (lib/usage/usage-report.ts). Made-up counts only. Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { crossedLimit, outOfCredit, usageSection, warningEmail, warnPoint } from "@/lib/usage/usage-report";
import { appLimits } from "@/lib/limits";

test("80% point, and exactly one run passes it", () => {
  assert.equal(warnPoint(200), 160);
  assert.equal(warnPoint(1500), 1200);
  assert.equal(warnPoint(1), 1);
  const limits = { daily: 200, monthly: 1500 };
  assert.equal(crossedLimit({ day: 159, month: 500 }, limits), null);
  assert.equal(crossedLimit({ day: 160, month: 500 }, limits), "day");
  assert.equal(crossedLimit({ day: 161, month: 500 }, limits), null); // already warned by the 160th
  assert.equal(crossedLimit({ day: 20, month: 1200 }, limits), "month");
  assert.equal(crossedLimit({ day: 160, month: 1200 }, { daily: 0, monthly: 1500 }), "month"); // switched-off limit never warns
});

test("recap section and warning email: counts only, flags what's over 80%", () => {
  const text = usageSection({ week: 40, today: 170, month: 300 }, { daily: 200, monthly: 1500 }, { answersToday: 10, answersMonth: 50 }, { dailyAnswers: 200, monthlyAnswers: 2000 });
  assert.match(text, /Analyses in the last 7 days: 40/);
  assert.match(text, /last 24 hours: 170 of 200 \(85%\)  <- over 80%/);
  assert.match(text, /last 30 days: 300 of 1500 \(20%\)$/m);
  assert.match(text, /Q&A answers in the last 24 hours: 10 of 200 \(5%\)/);
  assert.match(usageSection({ week: 0, today: 0, month: 0 }, { daily: 0, monthly: 1500 }), /switched off/);
  const mail = warningEmail("day", 160, 200);
  assert.match(mail.subject, /80% of the daily analysis limit/);
  assert.match(mail.text, /160 of 200 analyses were used in the last 24 hours/);
  assert.deepEqual(appLimits({} as NodeJS.ProcessEnv), { daily: 200, monthly: 1500 });
  assert.deepEqual(appLimits({ APP_DAILY_LIMIT: "0", APP_MONTHLY_LIMIT: "x" } as unknown as NodeJS.ProcessEnv), { daily: 0, monthly: 1500 });
});

test("spots an empty balance, not other errors", () => {
  assert.equal(outOfCredit(402, ""), true);
  assert.equal(outOfCredit(400, '{"type":"error","error":{"type":"invalid_request_error","message":"Your credit balance is too low to access the Anthropic API."}}'), true);
  assert.equal(outOfCredit(401, '{"error":"Your account balance is insufficient"}'), true);
  assert.equal(outOfCredit(400, '{"error":"Invalid audio URL"}'), false);
  assert.equal(outOfCredit(429, "rate limited"), false);
  assert.equal(outOfCredit(500, ""), false);
});
