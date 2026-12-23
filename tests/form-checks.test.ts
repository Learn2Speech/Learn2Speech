// Form checks (lib/form-checks.ts). Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { authErrorText, codeDigits, OFFLINE } from "@/lib/form-checks";

test("emailed code: spaces, extra text and other digits still work", () => {
  assert.equal(codeDigits("123 456"), "123456");
  assert.equal(codeDigits("Code: 123-456."), "123456");
  assert.equal(codeDigits("١٢٣٤٥٦"), "123456"); // Arabic
  assert.equal(codeDigits("۰۹۸۷۶۵"), "098765"); // Persian
  assert.equal(codeDigits("1234567"), "123456");
});

test("login errors: a dropped connection is explained, other errors are kept", () => {
  assert.equal(authErrorText({ name: "AuthRetryableFetchError", message: "Failed to fetch" }), OFFLINE);
  assert.equal(authErrorText({ name: "AuthApiError", message: "Invalid login credentials" }), "Invalid login credentials");
});
