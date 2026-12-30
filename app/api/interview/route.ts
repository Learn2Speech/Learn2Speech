// DELETE /api/interview: deletes all of your own interview practice (rounds, answers, flagged questions). Interview
// rounds aren't tied to a recording, so deleting a recording can't remove them; this can. Free, owner only: every
// delete is limited to your own user id. Usage counts (qa_usage_log) stay, so it doesn't give answers back.
import { createAdminSupabase } from "@/lib/supabase-admin";
import { createServerSupabase } from "@/lib/supabase-server";
import { json, notMigrated } from "@/lib/qa/server";

export async function DELETE() {
  const supabase = await createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return json({ error: "Please log in." }, 401);
  const admin = createAdminSupabase();
  // answers go with their rounds (on delete cascade, migration 0017)
  const rounds = await admin.from("qa_rounds").delete().eq("user_id", user.id).eq("kind", "interview");
  const flags = await admin.from("qa_flags").delete().eq("user_id", user.id).eq("kind", "interview");
  const code = rounds.error?.code ?? flags.error?.code;
  if (code && notMigrated(code)) return json({ ok: true }); // nothing can exist yet
  return code ? json({ error: "Could not delete your interview practice. Please try again." }, 500) : json({ ok: true });
}
