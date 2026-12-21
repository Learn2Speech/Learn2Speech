// First-run welcome (components/onboarding/welcome.tsx): who sees it. Once per account, only for new accounts.
// - "Seen" is saved on the account (user_metadata.welcome), so it follows the person to other devices, and
//   in this browser (WELCOME_KEY + user id) so later visits skip the check without asking the server.
// - Accounts made before the welcome existed never get it (WELCOME_SINCE), and neither does anyone who
//   already has a recording: they're past the first run.
export const WELCOME_SINCE = "2026-12-21T00:00:00Z";
export const WELCOME_KEY = "l2s-welcome-seen";

export function shouldWelcome(user: { createdAt: string; seen: unknown }, hasRecordings: boolean): boolean {
  if (user.seen) return false;
  if (!(Date.parse(user.createdAt) >= Date.parse(WELCOME_SINCE))) return false; // older account, or a date we can't read
  return !hasRecordings;
}
