// First-run welcome (lib/onboarding/onboarding.ts). Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { shouldWelcome, WELCOME_SINCE } from "@/lib/onboarding/onboarding";

test("new accounts with no recordings see the welcome once", () => {
  assert.equal(shouldWelcome({ createdAt: "2026-12-22T10:00:00Z", seen: undefined }, false), true);
  assert.equal(shouldWelcome({ createdAt: WELCOME_SINCE, seen: undefined }, false), true);
  assert.equal(shouldWelcome({ createdAt: "2026-12-22T10:00:00Z", seen: "2026-12-22T10:05:00Z" }, false), false); // seen
});

test("existing users and people past their first recording never see it", () => {
  assert.equal(shouldWelcome({ createdAt: "2026-10-01T10:00:00Z", seen: undefined }, false), false); // older account
  assert.equal(shouldWelcome({ createdAt: "2026-12-22T10:00:00Z", seen: undefined }, true), false);  // has a recording
  assert.equal(shouldWelcome({ createdAt: "not a date", seen: undefined }, false), false);
});
