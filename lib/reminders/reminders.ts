// Practice reminders by email: opt-in, at most one email a week. Set on the Progress page
// (components/reminders/reminders-row.tsx), sent by the daily job (app/api/cron/reminders/route.ts).
//
// Where things are kept (no table, so no migration; deleting the account deletes all of it):
// - The user's choices: user_metadata.reminders. Users can edit their own user_metadata, so the job re-checks
//   every value here (readReminders) and treats anything odd as "off".
// - What was sent: app_metadata.reminders_sent. Only the server (service key) can write app_metadata, so
//   nobody can get around the once-a-week cap.
//
// Two kinds of email:
// - weekly: on the day of the week they picked (in their own time zone), only if they haven't finished a
//   practice in the last QUIET_DAYS days. People who are practicing don't get nagged.
// - speech: they can add the date of an upcoming speech; one email goes 2 days before (or 1, if the job
//   missed the 2-day mark). While a speech is under a week away the weekly email waits, so the cap doesn't
//   swallow the speech reminder.
// The cap: nothing if an email went in the last CAP_DAYS days (6, not 7, so a weekly email on the same
// weekday still fits when the job runs a little earlier one week than the last).
import { addDays, dayKey } from "@/lib/streak/streak";

export type Reminders = {
  email: boolean;
  day: number;               // 0 = Sunday ... 6 = Saturday, in their time zone
  timeZone: string;          // from their browser when they saved, e.g. "America/Chicago"
  speechDate: string | null; // "2026-12-24", a day in their time zone
  consentedAt: string | null; // when they turned emails on (kept as a record of the opt-in)
};
export type SentState = { last: string | null; speech: string | null }; // ISO time; the speech date reminded about

export const OFF: Reminders = { email: false, day: 1, timeZone: "UTC", speechDate: null, consentedAt: null };
export const CAP_DAYS = 6;
export const QUIET_DAYS = 5;
export const SPEECH_DAYS_AHEAD = 90; // furthest speech date the form accepts
export const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function validTimeZone(tz: unknown): tz is string {
  if (typeof tz !== "string" || tz.length > 64) return false;
  try { new Intl.DateTimeFormat("en-US", { timeZone: tz }); return true; } catch { return false; }
}
const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
export function validDateKey(value: unknown): value is string {
  if (typeof value !== "string" || !DATE_KEY.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

// Re-checks saved choices. Anything that doesn't look right means no emails.
export function readReminders(value: unknown): Reminders {
  if (!value || typeof value !== "object") return OFF;
  const v = value as Record<string, unknown>;
  const day = Number.isInteger(v.day) && (v.day as number) >= 0 && (v.day as number) <= 6 ? (v.day as number) : 1;
  const timeZone = validTimeZone(v.timeZone) ? v.timeZone : "UTC";
  return {
    email: v.email === true && validTimeZone(v.timeZone),
    day,
    timeZone,
    speechDate: validDateKey(v.speechDate) ? v.speechDate : null,
    consentedAt: typeof v.consentedAt === "string" ? v.consentedAt : null,
  };
}
export function readSent(value: unknown): SentState {
  const v = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  return {
    last: typeof v.last === "string" && !Number.isNaN(Date.parse(v.last)) ? v.last : null,
    speech: validDateKey(v.speech) ? v.speech : null,
  };
}

const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
const weekday = (key: string) => new Date(`${key}T00:00:00Z`).getUTCDay();

export type Decision = { kind: "weekly"; daysSince: number | null } | { kind: "speech"; speechDate: string; daysUntil: number } | null;

// What (if anything) to send this person today. lastPractice: their newest finished practice of 15 s or
// more (ISO), or null if none.
export function decide(prefs: Reminders, sent: SentState, lastPractice: string | null, now: Date): Decision {
  if (!prefs.email) return null;
  if (sent.last && now.getTime() - Date.parse(sent.last) < CAP_DAYS * 86_400_000) return null;
  const today = dayKey(now, prefs.timeZone);
  const sinceDays = lastPractice ? daysBetween(dayKey(new Date(lastPractice), prefs.timeZone), today) : null;

  if (prefs.speechDate) {
    const until = daysBetween(today, prefs.speechDate);
    if (until >= 1 && until <= 2 && sent.speech !== prefs.speechDate) return { kind: "speech", speechDate: prefs.speechDate, daysUntil: until };
    if (until >= 0 && until <= 7) return null; // the speech email is coming (or done): the weekly one waits
  }
  if (weekday(today) !== prefs.day) return null;
  if (sinceDays !== null && sinceDays < QUIET_DAYS) return null;
  return { kind: "weekly", daysSince: sinceDays };
}

// --- the email -------------------------------------------------------------------------------------------

// "Thursday, December 24" for a day key, without time-zone shifts
export const speechDayLong = (key: string) => new Date(`${key}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });
const speechWeekday = (key: string) => DAY_NAMES[weekday(key)];

export function reminderEmail(decision: Exclude<Decision, null>, site: string, unsubscribeUrl: string): { subject: string; text: string } {
  const footer = `\n\n--\nYou're getting this because you turned on practice reminders on Learn2Speech. ` +
    `At most one email a week.\nChange the day or your speech date: ${site}/progress#reminders-heading\n` +
    `Stop these emails (one click): ${unsubscribeUrl}\n`;
  if (decision.kind === "speech") {
    const when = decision.daysUntil === 1 ? "tomorrow" : `on ${speechDayLong(decision.speechDate)}`;
    return {
      subject: `Practice before ${speechWeekday(decision.speechDate)}'s speech`,
      text: `Hi,\n\nYour speech is ${when}. One or two practice runs now make the real one feel familiar.\n\n` +
        `Record a run: ${site}/record\n\nGood luck!${footer}`,
    };
  }
  const gap = decision.daysSince === null
    ? "You haven't recorded a practice run yet."
    : `It's been ${decision.daysSince} days since your last practice run.`;
  return {
    subject: "Time for a quick practice run?",
    text: `Hi,\n\n${gap} A two-minute run is enough to keep your progress going.\n\nRecord a run: ${site}/record${footer}`,
  };
}

// --- the Progress page row ---------------------------------------------------------------------------------

export function describeReminders(r: Reminders, today: string | null): string {
  if (!r.email) return "Off. Get an email when you haven't practiced for a while, or before a speech.";
  const speech = r.speechDate && today && r.speechDate >= today ? ` Speech on ${speechDayLong(r.speechDate)}.` : "";
  return `Email on ${DAY_NAMES[r.day]}s when you haven't practiced for ${QUIET_DAYS} days.${speech}`;
}
export const lastSpeechDay = (today: string) => addDays(today, SPEECH_DAYS_AHEAD);
