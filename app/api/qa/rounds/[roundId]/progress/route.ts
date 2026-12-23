// POST /api/qa/rounds/<roundId>/progress: { index } moves to that question (so Resume opens there), { finish: true }
// ends the round. Free: no paid call. Only the owner's active round can change (row level security finds it first).
import { createAdminSupabase } from "@/lib/supabase-admin";
import { createServerSupabase } from "@/lib/supabase-server";
import { json, loadRound } from "@/lib/qa/server";

export async function POST(request: Request, { params }: { params: Promise<{ roundId: string }> }) {
  const { roundId } = await params;
  const supabase = await createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return json({ error: "Please log in." }, 401);
  const round = await loadRound(supabase, roundId);
  if (!round) return json({ error: "Round not found." }, 404);
  let body: { index?: unknown; finish?: unknown };
  try { body = await request.json(); } catch { return json({ error: "Something went wrong." }, 400); }
  if (round.status !== "active") return json({ ok: true });
  const admin = createAdminSupabase();
  const change = body.finish === true
    ? { status: "done", finished_at: new Date().toISOString(), current_index: round.questions.length }
    : Number.isInteger(body.index) && (body.index as number) >= 0 && (body.index as number) <= round.questions.length
      ? { current_index: body.index as number }
      : null;
  if (!change) return json({ error: "Something went wrong." }, 400);
  const { error } = await admin.from("qa_rounds").update(change).eq("id", round.id).eq("user_id", user.id).eq("status", "active");
  return error ? json({ error: "Could not save your place." }, 500) : json({ ok: true });
}
