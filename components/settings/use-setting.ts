"use client";
// Reading and changing one setting (lib/settings/settings.ts). A change shows at once, is kept in this browser,
// and, when logged in, is saved to the account.
import { useSyncExternalStore } from "react";
import { createClient } from "@/lib/supabase";
import { SETTINGS, toAccount, type SettingName, type Settings } from "@/lib/settings/settings";

// The login this browser's settings belong to (its session id), LOGGED_OUT after a logout, or missing
export const OWNER_KEY = "l2s-settings-login";
export const LOGGED_OUT = "out";
const CHANGED = "l2s-settings-changed";

const memory = new Map<string, string>(); // when browser storage is blocked (private mode), settings still work this visit
export const readStored = (key: string) => { try { return localStorage.getItem(key); } catch { return memory.get(key) ?? null; } };
export function writeStored(key: string, value: string | null) {
  try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value); }
  catch { if (value === null) memory.delete(key); else memory.set(key, value); }
}
export const announceSettings = () => window.dispatchEvent(new Event(CHANGED));

export function subscribeSettings(listener: () => void) {
  window.addEventListener("storage", listener); // changed in another tab
  window.addEventListener(CHANGED, listener);
  return () => { window.removeEventListener("storage", listener); window.removeEventListener(CHANGED, listener); };
}

// One save at a time; changes made meanwhile go together in the next one. A failed save is kept for the next try.
let waiting: Settings = {};
let saving: Promise<void> | null = null;
export function saveToAccount(changes: Settings): Promise<void> {
  waiting = { ...waiting, ...changes };
  saving ??= (async () => {
    while (Object.keys(waiting).length > 0) {
      const batch = waiting;
      waiting = {};
      const { error } = await createClient().auth.updateUser({ data: toAccount(batch) });
      if (error) { waiting = { ...batch, ...waiting }; break; }
    }
  })().catch(() => {}).finally(() => { saving = null; });
  return saving;
}
// Before logging out: finish what's still unsaved, but never keep someone waiting on a bad connection
export const finishSaving = () => Promise.race([saveToAccount({}), new Promise<void>((done) => setTimeout(done, 3000))]);
export const forgetUnsaved = () => { waiting = {}; };

export function setSetting(name: SettingName, value: string) {
  writeStored(SETTINGS[name].key, value);
  announceSettings();
  if ((readStored(OWNER_KEY) ?? LOGGED_OUT) !== LOGGED_OUT) void saveToAccount({ [name]: value });
}

export function readSetting(name: SettingName): string | null {
  const value = readStored(SETTINGS[name].key);
  return value !== null && SETTINGS[name].valid(value) ? value : null;
}

// The saved value, or null when it was never changed (and on the server)
export function useSetting(name: SettingName): string | null {
  return useSyncExternalStore(subscribeSettings, () => readSetting(name), () => null);
}
