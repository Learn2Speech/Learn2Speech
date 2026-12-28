// The settings that follow an account: which ones there are, where they live, and what counts as a valid value.
// - In the browser: localStorage, under `key`. Pages read them from there, so nothing waits for the server.
// - On the account: user_metadata.setting_<name>, one field each, so two devices changing different settings
//   don't overwrite each other. People can edit their own user_metadata, so values are checked when read.
// Logging in brings the account's settings to the browser; logging out clears them (components/settings/).
// Add a new one here, then use useSetting(name), and list it in /privacy.
import { isSpeechLength } from "@/lib/impromptu/topics";
import { isVoiceSetting } from "@/lib/qa/voices";

const onOff = (v: string) => v === "on" || v === "off";
export const SETTINGS = {
  theme: { key: "theme", valid: (v: string) => v === "light" || v === "dark" || v === "system" }, // the key next-themes uses
  sound: { key: "l2s-sound", valid: onOff },
  space_shortcut: { key: "l2s-space-shortcut", valid: onOff },
  impromptu_intro: { key: "l2s-impromptu-intro", valid: (v: string) => v === "seen" },
  speech_length: { key: "l2s-speech-length", valid: (v: string) => isSpeechLength(Number(v)) },
  think_first: { key: "l2s-think-first", valid: onOff },
  time_signals: { key: "l2s-time-signals", valid: onOff }, // green, yellow and red cards in Impromptu (off unless turned on)
  live_fillers_free: { key: "l2s-live-fillers-free", valid: onOff },
  live_fillers_impromptu: { key: "l2s-live-fillers-impromptu", valid: onOff },
  hide_duplicates: { key: "l2s-hide-duplicates", valid: onOff },
  side_menu: { key: "l2s-side-menu", valid: onOff }, // off = tucked away; app/layout.tsx reads the key too
  pin_chart: { key: "l2s-pin-chart", valid: onOff },
  qa_voice: { key: "l2s-qa-voice", valid: onOff }, // the Q&A coach speaks out loud (on unless turned off)
  qa_offer: { key: "l2s-qa-offer", valid: onOff }, // offer Q&A on results; asked before a speech (components/qa/qa-ask.tsx)
  qa_voice_id: { key: "l2s-qa-voice-id", valid: isVoiceSetting }, // which voice (lib/qa/voices.ts)
} as const;
export type SettingName = keyof typeof SETTINGS;
export type Settings = Partial<Record<SettingName, string>>;
export const SETTING_NAMES = Object.keys(SETTINGS) as SettingName[];

// The valid settings in some saved values; anything else is dropped
export function pickValid(read: (name: SettingName) => unknown): Settings {
  const found: Settings = {};
  for (const name of SETTING_NAMES) {
    const value = read(name);
    if (typeof value === "string" && SETTINGS[name].valid(value)) found[name] = value;
  }
  return found;
}

export const fromAccount = (meta: Record<string, unknown> | undefined) => pickValid((name) => meta?.[`setting_${name}`]);
export const toAccount = (settings: Settings) =>
  Object.fromEntries(Object.entries(settings).map(([name, value]) => [`setting_${name}`, value]));

// At login the account wins. What it doesn't have yet is taken from this browser (accounts from before settings
// were saved), except light mode when a logout set it (afterLogout): that says nothing about this person, so they go
// back to "system", which is what they had if they never pressed the light/dark switch.
export function atLogin(account: Settings, browser: Settings, afterLogout: boolean): { apply: Settings; save: Settings; theme?: string } {
  const lightFromLogout = afterLogout && browser.theme === "light";
  const save: Settings = {};
  for (const name of SETTING_NAMES) {
    if (account[name] === undefined && browser[name] !== undefined && !(name === "theme" && lightFromLogout)) save[name] = browser[name];
  }
  return { apply: account, save, theme: account.theme ?? (lightFromLogout ? "system" : undefined) };
}
