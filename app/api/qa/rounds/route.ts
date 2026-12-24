// POST /api/qa/rounds: start a round of questions about one finished impromptu run.
// Body: { recordingId, difficulty, count, fromFlags? }
// - A new round: checks the answers left cover it, reserves 1 of today's rounds, asks Claude for the questions once.
// - fromFlags: the flagged questions of that recording, no Claude call and no round used (lib/qa/limits.ts).
// An unfinished round of the same recording is closed first (one active round per recording, migration 0017).
import { createAdminSupabase } from "@/lib/supabase-admin";
import { createServerSupabase } from "@/lib/supabase-server";
import { UserFacingError } from "@/lib/user-error";
import { callClaude } from "@/lib/qa/claude";
import { questionsRequest } from "@/lib/qa/prompts";
import { json, loadQaRecording, readQuestions } from "@/lib/qa/server";
import { isDifficulty, isRoundSize, type Question } from "@/lib/qa/types";
import { qaLeftFor, release, reserve } from "@/lib/qa/usage";
import { parseQuestions } from "@/lib/qa/validate";

export const maxDuration = 30;

export async function POST(request: Request) {
  const supabase = await createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return json({ error: "Please log in." }, 401);
  let body: { recordingId?: unknown; difficulty?: unknown; count?: unknown; fromFlags?: unknown };
  try { body = await request.json(); } catch { return json({ error: "Something went wrong. Please try again." }, 400); }
  const fromFlags = body.fromFlags === true;
  if (!isDifficulty(body.difficulty) || (!fromFlags && !isRoundSize(body.count)) || typeof body.recordingId !== "string") {
    return json({ error: "Something went wrong. Please try again." }, 400);
  }
  const difficulty = body.difficulty;
  const recording = await loadQaRecording(supabase, body.recordingId);
  if (!recording) return json({ error: "Questions are only for finished recordings with words in them." }, 404);
  const missing = ["SUPABASE_SERVICE_ROLE_KEY", "ASSEMBLYAI_API_KEY", "ANTHROPIC_API_KEY"].filter((name) => !process.env[name]);
  if (missing.length) {
    console.error(`Q&A is not set up: missing ${missing.join(", ")}.`);
    return json({ error: "Q&A isn't available right now. Please try again later." }, 503);
  }
  const admin = createAdminSupabase();
  const left = await qaLeftFor(admin, user.id);
  if (!left) return json({ error: "Could not check your daily limit. Please try again." }, 500);

  let questions: Question[];
  let reserved: string[] = [];
  if (fromFlags) {
    const { data: flags } = await supabase.from("qa_flags").select("id, question").eq("recording_id", recording.id).order("created_at").limit(8);
    questions = readQuestions((flags ?? []).map((f) => ({ text: f.question, flagId: f.id })));
    if (questions.length === 0) return json({ error: "There are no flagged questions for this speech." }, 404);
    if (questions.length > left.answersLeft) return json({ error: `You have ${left.answersLeft} answers left today, and this needs ${questions.length}.` }, 429);
  } else {
    const count = body.count as number;
    // checked before anything is paid: a round that can't be finished isn't started
    if (count > left.answersLeft) return json({ error: `You have ${left.answersLeft} answers left today. Pick a shorter round.` }, 429);
    const r = await reserve(admin, user.id, "round");
    if (!r.ok) return json({ error: r.error }, r.status);
    reserved = r.ids;
    const started = Date.now();
    try {
      const reply = await callClaude(questionsRequest(recording.topic, recording.speech, difficulty, count), AbortSignal.timeout(20_000));
      const list = parseQuestions(reply, count);
      if (!list) {
        console.error(`Q&A questions reply didn't have ${count} usable questions.`);
        throw new UserFacingError("The coach's questions came back garbled. Please try again.");
      }
      questions = list.map((text) => ({ text, flagId: null }));
      console.log(JSON.stringify({ qa: "questions", count, ms: Date.now() - started }));
    } catch (err) {
      await release(admin, reserved); // a failed call doesn't use up a round
      return json({ error: err instanceof UserFacingError ? err.message : "The coach isn't available right now. Please try again." }, 502);
    }
  }

  // close an unfinished round of this recording, then start this one
  await admin.from("qa_rounds").update({ status: "done", finished_at: new Date().toISOString() })
    .eq("recording_id", recording.id).eq("user_id", user.id).eq("status", "active");
  const { data: round, error } = await admin.from("qa_rounds")
    .insert({ user_id: user.id, recording_id: recording.id, difficulty, questions, from_flags: fromFlags })
    .select("*").single();
  if (error || !round) {
    await release(admin, reserved);
    // 23505: another Start pressed at the same moment already made the round
    return json({ error: error?.code === "23505" ? "A round already started. Reload the page." : "Could not start the round. Please try again." }, error?.code === "23505" ? 409 : 500);
  }
  return json({ round: { ...round, questions } });
}
