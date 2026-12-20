// Server only (uses node:crypto). one-click unsubscribe for reminder emails (lib/reminders/reminders.ts).
// The link carries the user's id and a signature made with a server secret, so it only works for the
// person it was sent to and nobody can make one for someone else. No login needed.
import { createHmac, timingSafeEqual } from "node:crypto";

const sign = (userId: string, secret: string) => createHmac("sha256", secret).update(`reminders-unsubscribe:${userId}`).digest("base64url");
export function unsubscribeToken(userId: string, secret: string): string { return sign(userId, secret); }
export function checkUnsubscribeToken(userId: string, token: string, secret: string): boolean {
  if (!secret || !userId || !token) return false;
  const a = Buffer.from(sign(userId, secret)), b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}
export function unsubscribeSecret(): string {
  return process.env.CRON_SECRET && process.env.CRON_SECRET.length >= 16 ? process.env.CRON_SECRET : "";
}
