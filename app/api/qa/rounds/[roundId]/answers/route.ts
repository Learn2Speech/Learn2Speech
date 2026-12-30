// POST /api/qa/rounds/<roundId>/answers: one spoken answer in, the coach's reaction streamed back.
// Form fields: index (question, from 0), attempt (1, or 2 for "Try again"), audio (the recording), or reuse=1 instead
// of audio to re-run only the coach on a transcript that is already saved (free).
// The audio is never stored: it's checked, sent to AssemblyAI from memory, and dropped (lib/qa/transcribe.ts).
// The reply is a stream of JSON lines:
//   {"type":"heard","answerId":"...","seconds":41,"fillers":2,"text":"..."}  the transcript is in (counted in code)
//   {"type":"text","t":"..."}                  pieces of the coach's JSON reply as Claude writes them
//   {"type":"reaction"}                        the reaction is saved, so /api/qa/voice can say it (natural voices)
//   {"type":"done","answerId":"...","evaluation":{...}}  checked and saved
//   {"type":"silent"} / {"type":"error","error":"...","saved":true|false}  saved: retry with reuse=1, else send the audio again
import { createAdminSupabase } from "@/lib/supabase-admin";
import { createServerSupabase } from "@/lib/supabase-server";
import { UserFacingError } from "@/lib/user-error";
import { looksLikeAudio } from "@/lib/looks-like-audio";
import { findFillers } from "@/lib/metrics/fillers";
import { streamClaude } from "@/lib/qa/claude";
import { billableAnswers } from "@/lib/qa/limits";
import { evaluationRequest, interviewEvaluationRequest } from "@/lib/qa/prompts";
import { partialString } from "@/lib/qa/partial-json";
import { json, loadQaContext, loadRound } from "@/lib/qa/server";
import { transcribeClip } from "@/lib/qa/transcribe";
import { DIFFICULTIES, GRACE_MS, MAX_ATTEMPTS } from "@/lib/qa/types";
import { addUsage, release, reserve } from "@/lib/qa/usage";
import { cleanText, MAX_TRANSCRIPT_CHARS, parseEvaluation } from "@/lib/qa/validate";

export const maxDuration = 60;

// The browser records at 32 kbps (components/qa/use-answer-recorder.ts): 90 seconds is about 0.4 MB. Some phones
// ignore the bitrate, so there's room for that, well under Vercel's 4.5 MB request limit.
export const MAX_ANSWER_BYTES = 3 * 1024 * 1024;
const ALLOWED_TYPES = ["audio/webm", "audio/mp4", "audio/ogg", "audio/aac", "audio/x-m4a"];
const MIN_WORDS = 3; // fewer than this is treated as silence: no Claude call, and the retry isn't used up
const STALE_MS = 2 * 60 * 1000; // a try stuck mid-way this long (the server was stopped) can be taken over

export async function POST(request: Request, { params }: { params: Promise<{ roundId: string }> }) {
  const started = Date.now();
  const { roundId } = await params;
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_ANSWER_BYTES + 64 * 1024) return json({ error: "That recording is too big. Try a shorter answer." }, 413);
  const supabase = await createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return json({ error: "Please log in." }, 401);
  const round = await loadRound(supabase, roundId); // row level security: only your own round exists
  if (!round || round.status !== "active") return json({ error: "This round has ended. Start a new one." }, 404);
  // a speech round needs its own finished recording; an interview round its saved type (lib/qa/server.ts)
  const context = await loadQaContext(supabase, round);
  if (!context) return json({ error: round.kind === "interview" ? "This round can't be found. Start a new one." : "Questions are only for finished recordings with words in them." }, 404);

  let form: FormData;
  try { form = await request.formData(); } catch { return json({ error: "The recording didn't arrive. Please try again." }, 400); }
  const index = Number(form.get("index")), attempt = Number(form.get("attempt"));
  const reuse = form.get("reuse") === "1";
  const audio = form.get("audio");
  if (!Number.isInteger(index) || index < 0 || index >= round.questions.length || !Number.isInteger(attempt) || attempt < 1 || attempt > MAX_ATTEMPTS) {
    return json({ error: "Something went wrong. Please try again." }, 400);
  }
  const limitMs = DIFFICULTIES[round.difficulty].seconds * 1000;
  let bytes: Blob | null = null;
  if (!reuse) {
    if (!(audio instanceof Blob) || audio.size === 0) return json({ error: "The recording didn't arrive. Please try again." }, 400);
    if (audio.size > MAX_ANSWER_BYTES) return json({ error: "That recording is too big. Try a shorter answer." }, 413);
    const type = audio.type.split(";")[0].trim().toLowerCase();
    // the type comes from the browser, so the first bytes are checked too, before anything is paid for
    if (!ALLOWED_TYPES.includes(type) || !looksLikeAudio(new Uint8Array(await audio.slice(0, 4096).arrayBuffer()))) {
      return json({ error: "That recording isn't in a format we can use." }, 415);
    }
    // Read it all into memory now, while the request is open. Handing the uploaded file itself on to AssemblyAI
    // after the reply had started streaming once left their fast transcriber waiting until our time limit.
    bytes = new Blob([await audio.arrayBuffer()], { type: audio.type });
  }

  const admin = createAdminSupabase();
  // "Try again" needs a finished first answer
  if (attempt === 2) {
    const { data: first } = await supabase.from("qa_answers").select("status").eq("round_id", round.id).eq("question_index", index).eq("attempt", 1).maybeSingle();
    if (first?.status !== "done") return json({ error: "Answer the question once before trying again." }, 409);
  }

  // Claim the try. The unique (round, question, attempt) row is the lock: a repeated request finds it.
  const key = { round_id: round.id, question_index: index, attempt };
  const { data: existing } = await supabase.from("qa_answers").select("id, status, transcript, duration_ms, filler_count, evaluation, updated_at").match(key).maybeSingle();
  if (existing?.status === "done") return json({ error: "This answer is already done.", answerId: existing.id }, 409);
  const stale = existing && Date.now() - new Date(existing.updated_at).getTime() > STALE_MS;
  const canRecord = !existing || existing.status === "silent" || (existing.status === "failed" && !existing.transcript) || (stale && !existing.transcript);
  const canReuse = existing && existing.transcript && (existing.status === "failed" || stale);
  if (reuse ? !canReuse : !canRecord) {
    return json({ error: existing?.transcript ? "Your answer is saved. Press Try again to get the coach's reply." : "That answer is still being worked on." }, 409);
  }
  const now = new Date().toISOString();
  let answerId: string;
  if (!existing) {
    const { data: row, error } = await admin.from("qa_answers").insert({ ...key, user_id: user.id, status: "transcribing" }).select("id").single();
    if (error || !row) return json({ error: error?.code === "23505" ? "That answer is still being worked on." : "Could not save your answer. Please try again." }, error?.code === "23505" ? 409 : 500);
    answerId = row.id;
  } else {
    // only take it over if it's still in the state we read (another request may have just claimed it)
    const { data: claimed } = await admin.from("qa_answers").update({ status: reuse ? "evaluating" : "transcribing", updated_at: now })
      .eq("id", existing.id).eq("user_id", user.id).eq("status", existing.status).eq("updated_at", existing.updated_at).select("id");
    if (!claimed?.length) return json({ error: "That answer is still being worked on." }, 409);
    answerId = existing.id;
  }
  const backTo = async (status: string) => { await admin.from("qa_answers").update({ status, updated_at: new Date().toISOString() }).eq("id", answerId); };

  // a new transcription is paid for, so it's counted; re-running the coach on a saved transcript is not
  let reserved: string[] = [];
  if (!reuse) {
    const r = await reserve(admin, user.id, "answer");
    if (!r.ok) {
      if (existing) await backTo(existing.status); else await admin.from("qa_answers").delete().eq("id", answerId);
      return json({ error: r.error }, r.status);
    }
    reserved = r.ids;
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (line: object) => controller.enqueue(encoder.encode(`${JSON.stringify(line)}\n`));
      const timing: Record<string, number | string | null> = { qa: "answer", reuse: reuse ? 1 : 0 };
      let saved = reuse; // is the transcript saved? Then a retry only re-runs the coach (reuse=1), for free
      try {
        let transcript: string, durationMs: number, fillers: number;
        if (bytes) {
          const t0 = Date.now();
          let heard;
          try {
            heard = await transcribeClip(bytes, limitMs + GRACE_MS);
          } catch (err) {
            await release(admin, reserved); // nothing came back, so nothing is counted
            await backTo("failed");
            throw err;
          }
          timing.via = heard.via; timing.bytes = bytes.size; timing.transcribeMs = Date.now() - t0;
          // an overlong clip counts as more answers (lib/qa/limits.ts billableAnswers)
          await addUsage(admin, user.id, "answer", billableAnswers(heard.durationMs, limitMs + GRACE_MS) - 1);
          durationMs = Math.min(heard.durationMs, limitMs + GRACE_MS);
          transcript = cleanText(heard.text).slice(0, MAX_TRANSCRIPT_CHARS);
          fillers = findFillers(heard.words.map((text) => ({ text, start: 0, end: 0, confidence: 1 }))).length;
          if (heard.words.length < MIN_WORDS) {
            await admin.from("qa_answers").update({ status: "silent", transcript: null, duration_ms: durationMs, filler_count: 0, updated_at: new Date().toISOString() }).eq("id", answerId);
            send({ type: "silent" });
            return;
          }
          await admin.from("qa_answers").update({ status: "evaluating", transcript, duration_ms: durationMs, filler_count: fillers, updated_at: new Date().toISOString() }).eq("id", answerId);
        } else {
          transcript = existing!.transcript!;
          durationMs = existing!.duration_ms ?? 0;
          fillers = existing!.filler_count ?? 0;
        }
        saved = true;
        const seconds = Math.round(durationMs / 1000);
        send({ type: "heard", answerId, seconds, fillers, text: transcript });

        const t1 = Date.now();
        let reply, written = "", reactionSaved = false;
        try {
          const asked = { question: round.questions[index].text, answer: transcript, difficulty: round.difficulty, seconds, limitSeconds: limitMs / 1000, fillers };
          const body = context.kind === "interview"
            ? interviewEvaluationRequest({ ...asked, context: context.interview })
            : evaluationRequest({ ...asked, topic: context.topic });
          reply = await streamClaude(body, (t) => {
            send({ type: "text", t });
            written += t;
            // the reaction is complete: save it now, so a natural voice can start saying it while the rest is written
            if (!reactionSaved && partialString(written, "reaction")?.complete) {
              reactionSaved = true;
              const reaction = cleanText(partialString(written, "reaction")!.text).slice(0, 260);
              void admin.from("qa_answers").update({ evaluation: { reaction } }).eq("id", answerId).eq("status", "evaluating")
                .then(() => send({ type: "reaction" }), () => {});
            }
          }, AbortSignal.timeout(30_000));
        } catch (err) {
          await backTo("failed"); // the transcript stays, so the retry is free
          throw err;
        }
        timing.claudeFirstMs = reply.firstMs; timing.claudeMs = Date.now() - t1;
        const evaluation = parseEvaluation(reply.text, transcript);
        if (!evaluation) {
          await backTo("failed");
          throw new UserFacingError("The coach's reply came back garbled. Press Try again: it won't use up an answer.");
        }
        await admin.from("qa_answers").update({ status: "done", evaluation, updated_at: new Date().toISOString() }).eq("id", answerId);
        // a flagged question practiced again: keep its first evaluation, update the latest
        const flagId = round.questions[index].flagId;
        if (flagId) await admin.from("qa_flags").update({ latest_evaluation: evaluation, updated_at: new Date().toISOString() }).eq("id", flagId).eq("user_id", user.id);
        send({ type: "done", answerId, evaluation });
      } catch (err) {
        if (!(err instanceof UserFacingError)) console.error("Q&A answer failed:", err instanceof Error ? err.name : err);
        send({ type: "error", error: err instanceof UserFacingError ? err.message : "Something went wrong. Please try again.", saved });
      } finally {
        timing.totalMs = Date.now() - started;
        console.log(JSON.stringify(timing)); // timings only, never what was said
        controller.close();
      }
    },
  });
  return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" } });
}
