// Settings that follow the account (lib/settings/settings.ts). Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { atLogin, fromAccount, toAccount } from "@/lib/settings/settings";

test("settings survive the trip to the account and back", () => {
  const settings = { theme: "dark", sound: "off", speech_length: "90" };
  assert.deepEqual(fromAccount(toAccount(settings)), settings);
});

test("anything invalid on the account is ignored", () => {
  assert.deepEqual(fromAccount({ setting_theme: "<script>", setting_sound: 1, setting_speech_length: "91", setting_other: "on", theme: "dark" }), {});
  assert.deepEqual(fromAccount(undefined), {});
});

test("at login the account wins, and only fills its gaps from the browser", () => {
  assert.deepEqual(atLogin({ theme: "light" }, { theme: "dark", sound: "off" }, false),
    { apply: { theme: "light" }, save: { sound: "off" }, theme: "light" });
  assert.deepEqual(atLogin({}, { theme: "light" }, false).save, { theme: "light" }); // chosen before settings were saved
});

test("the light mode set by logging out is not taken for the person's choice", () => {
  assert.deepEqual(atLogin({}, { theme: "light" }, true), { apply: {}, save: {}, theme: "system" });
  assert.equal(atLogin({ theme: "dark" }, { theme: "light" }, true).theme, "dark");
  assert.deepEqual(atLogin({}, { theme: "dark" }, true).save, { theme: "dark" }); // pressed the switch on the login page
});
