// Only Vercel Cron can run our scheduled jobs: it must send "Authorization: Bearer <CRON_SECRET>", and
// CRON_SECRET must be set (16+ characters).
import { timingSafeEqual } from "node:crypto";

export function cronAuthorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}
