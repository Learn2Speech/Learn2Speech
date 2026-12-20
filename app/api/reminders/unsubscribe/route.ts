// POST /api/reminders/unsubscribe?u=<user id>&t=<signature>: turns reminder emails off. No login needed: the
// signature (lib/reminders/unsubscribe.ts) proves the link came from an email we sent that person.
// Mail apps call this directly for their own one-click Unsubscribe button (List-Unsubscribe-Post, RFC 8058);
// the /unsubscribe page calls it when its button is pressed. POST only, so a link scanner opening the
// email's links can't turn reminders off by itself.
import { createAdminSupabase } from "@/lib/supabase-admin";
import { checkUnsubscribeToken, unsubscribeSecret } from "@/lib/reminders/unsubscribe";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  const url = new URL(request.url);
  const id = url.searchParams.get("u") ?? "";
  const token = url.searchParams.get("t") ?? "";
  if (!UUID.test(id) || !checkUnsubscribeToken(id, token, unsubscribeSecret())) {
    return Response.json({ error: "This unsubscribe link isn't valid. Turn reminders off on your Progress page instead." }, { status: 400 });
  }
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return Response.json({ error: "Couldn't unsubscribe right now. Please try again later." }, { status: 503 });
  const admin = createAdminSupabase();
  const { data, error } = await admin.auth.admin.getUserById(id);
  if (error || !data.user) return Response.json({ ok: true }); // account deleted: nothing will be sent anyway
  const meta = data.user.user_metadata ?? {};
  const reminders = meta.reminders && typeof meta.reminders === "object" ? meta.reminders : {};
  const { error: saveError } = await admin.auth.admin.updateUserById(id, { user_metadata: { ...meta, reminders: { ...reminders, email: false } } });
  if (saveError) {
    console.error(`Unsubscribe failed: ${saveError.message}`);
    return Response.json({ error: "Couldn't unsubscribe right now. Please try again later." }, { status: 500 });
  }
  return Response.json({ ok: true });
}
