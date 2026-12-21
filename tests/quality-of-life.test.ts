// Space shortcut (lib/space-shortcut.ts) and resumable uploads (lib/resumable-upload.ts). Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { isSpaceShortcut, type KeyInfo } from "@/lib/space-shortcut";
import { pickPrevious } from "@/lib/resumable-upload";

const press = (over: Partial<KeyInfo> = {}): KeyInfo => ({ key: " ", repeat: false, modifier: false, tag: "BODY", role: null, editable: false, dialogOpen: false, ...over });

test("Space works when nothing that uses Space has focus", () => {
  assert.equal(isSpaceShortcut(press()), true);
  assert.equal(isSpaceShortcut(press({ tag: "MAIN" })), true);
  assert.equal(isSpaceShortcut(press({ tag: "DIV", role: "group" })), true);
});

test("Space is left alone for buttons, fields, players, popups, held keys and other keys", () => {
  for (const tag of ["BUTTON", "a", "INPUT", "TEXTAREA", "SELECT", "AUDIO"]) assert.equal(isSpaceShortcut(press({ tag })), false, tag);
  for (const role of ["button", "switch", "slider", "checkbox", "menuitem"]) assert.equal(isSpaceShortcut(press({ tag: "DIV", role })), false, role);
  assert.equal(isSpaceShortcut(press({ editable: true })), false);
  assert.equal(isSpaceShortcut(press({ dialogOpen: true })), false);
  assert.equal(isSpaceShortcut(press({ repeat: true })), false);
  assert.equal(isSpaceShortcut(press({ modifier: true })), false);
  assert.equal(isSpaceShortcut(press({ key: "Enter" })), false);
});

test("an unfinished upload is only continued in your own folder, recordings bucket, under 23 hours old", () => {
  const me = "11111111-1111-1111-1111-111111111111";
  const now = Date.parse("2026-12-21T12:00:00Z");
  const prev = (objectName: string, hoursAgo: number, bucketName = "recordings") => ({
    size: 1000, metadata: { objectName, bucketName }, urlStorageKey: objectName, uploadUrl: "https://x/upload", parallelUploadUrls: null,
    creationTime: new Date(now - hoursAgo * 3_600_000).toString(),
  });
  assert.equal(pickPrevious([], me, now), null);
  assert.equal(pickPrevious([prev("22222222-2222-2222-2222-222222222222/a.m4a", 1)], me, now), null); // another account
  assert.equal(pickPrevious([prev(`${me}/a.m4a`, 24)], me, now), null);                                // too old
  assert.equal(pickPrevious([prev(`${me}/a.m4a`, 1, "videos")], me, now), null);                      // another bucket
  assert.equal(pickPrevious([prev(`${me}/old.m4a`, 5), prev(`${me}/new.m4a`, 1)], me, now)?.metadata.objectName, `${me}/new.m4a`);
});
