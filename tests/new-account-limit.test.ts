// The smaller limit on an account's first day (lib/limits.ts). Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { limitMessage, NEW_ACCOUNT_LIMIT, USER_DAILY_LIMIT, usageLeft, userLimit } from "@/lib/limits";

const env = {} as NodeJS.ProcessEnv;
const now = Date.parse("2026-12-24T12:00:00.000Z");
const hoursAgo = (h: number) => new Date(now - h * 3600_000).toISOString();

test("first 24 hours get the small limit, then the normal one", () => {
  assert.equal(userLimit(hoursAgo(1), now), NEW_ACCOUNT_LIMIT);
  assert.equal(userLimit(hoursAgo(23.9), now), NEW_ACCOUNT_LIMIT);
  assert.equal(userLimit(hoursAgo(24), now), USER_DAILY_LIMIT);
  assert.equal(userLimit(hoursAgo(500), now), USER_DAILY_LIMIT);
  // unknown creation time: never lock a real user out
  assert.equal(userLimit(undefined, now), USER_DAILY_LIMIT);
  assert.equal(userLimit(null, now), USER_DAILY_LIMIT);
  assert.equal(userLimit("not a date", now), USER_DAILY_LIMIT);
});

test("the server refuses the 6th run on a first day, and says why", () => {
  assert.equal(limitMessage({ user: 5, today: 5, month: 5 }, env, 5), null);
  assert.match(limitMessage({ user: 6, today: 6, month: 6 }, env, 5)!, /New accounts get 5 analyses on their first day/);
  assert.match(limitMessage({ user: 21, today: 21, month: 21 }, env, 20)!, /Daily analysis limit/);
});

test("runs left agrees with the server on a first day; the next run opens at the earlier time", () => {
  const made = hoursAgo(2); // made 2 hours ago: the bigger limit arrives in 22 hours
  const oldest = hoursAgo(1); // first run 1 hour ago: it frees a place in 23 hours
  const left = usageLeft({ user: 5, today: 5, month: 5 }, oldest, env, made, now);
  assert.deepEqual(left, { limit: 5, left: 0, blocked: "you", nextAt: new Date(now + 22 * 3600_000).toISOString() });
  assert.deepEqual(usageLeft({ user: 2, today: 2, month: 2 }, oldest, env, made, now), { limit: 5, left: 3, blocked: null, nextAt: null });
  for (const user of [3, 4, 5]) {
    const blocked = usageLeft({ user, today: user, month: user }, oldest, env, made, now).blocked !== null;
    assert.equal(blocked, limitMessage({ user: user + 1, today: user + 1, month: user + 1 }, env, userLimit(made, now)) !== null);
  }
  assert.equal(usageLeft({ user: 19, today: 19, month: 19 }, oldest, env, hoursAgo(48), now).left, 1); // older account: 20
});
