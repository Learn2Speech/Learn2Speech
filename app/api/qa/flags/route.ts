// POST /api/qa/flags: { answerId, on } flags (or unflags) the question that answer was for, to practice it again;
// { flagId, on: false } removes a flag from the results page. Free: no paid call.
// A flag keeps the first evaluation and the latest one (updated when a flagged question is practiced again).
import { createAdminSupabase } from "@/lib/supabase-admin";
import { createServerSupabase } from "@/lib/supabase-server";
import { json, loadRound, UUID } from "@/lib/qa/server";
import { readEvaluation } from "@/lib/qa/validate";

const MAX_FLAGS = 8; // one practice round's worth per speech

export async function POST(request: Request) {
  const supabase = await createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return json({ error: "Please log in." }, 401);
  let body: { answerId?: unknown; flagId?: unknown; on?: unknown };
  try { body = await request.json(); } catch { return json({ error: "Something went wrong." }, 400); }
  const admin = createAdminSupabase();

  if (typeof body.flagId === "string" && body.on === false) {
    if (!UUID.test(body.flagId)) return json({ error: "Flag not found." }, 404);
    const { error } = await admin.from("qa_flags").delete().eq("id", body.flagId).eq("user_id", user.id);
    return error ? json({ error: "Could not remove the flag." }, 500) : json({ ok: true });
  }
  if (typeof body.answerId !== "string" || !UUID.test(body.answerId) || typeof body.on !== "boolean") return json({ error: "Something went wrong." }, 400);
  // row level security: only your own answer is found
  const { data: answer } = await supabase.from("qa_answers").select("round_id, question_index, evaluation, status").eq("id", body.answerId).maybeSingle();
  const round = answer ? await loadRound(supabase, answer.round_id) : null;
  const question = round?.questions[answer!.question_index];
  if (!answer || !round || !question) return json({ error: "Answer not found." }, 404);

  if (!body.on) {
    const { error } = await admin.from("qa_flags").delete().eq("user_id", user.id).eq("recording_id", round.recording_id).eq("question", question.text);
    return error ? json({ error: "Could not remove the flag." }, 500) : json({ ok: true, flagged: false });
  }
  const evaluation = answer.status === "done" ? readEvaluation(answer.evaluation) : null;
  if (!evaluation) return json({ error: "Flag a question once the coach has replied." }, 409);
  const { count } = await admin.from("qa_flags").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("recording_id", round.recording_id);
  const { data: had } = await admin.from("qa_flags").select("id").eq("user_id", user.id).eq("recording_id", round.recording_id).eq("question", question.text).maybeSingle();
  if (had) return json({ ok: true, flagged: true, flagId: had.id });
  if ((count ?? 0) >= MAX_FLAGS) return json({ error: `You can flag up to ${MAX_FLAGS} questions per speech. Remove one first.` }, 409);
  const { data: flag, error } = await admin.from("qa_flags").insert({
    user_id: user.id, recording_id: round.recording_id, question: question.text, difficulty: round.difficulty,
    first_evaluation: evaluation, latest_evaluation: evaluation,
  }).select("id").single();
  if (error?.code === "23505") return json({ ok: true, flagged: true });
  return error || !flag ? json({ error: "Could not flag it." }, 500) : json({ ok: true, flagged: true, flagId: flag.id });
}
