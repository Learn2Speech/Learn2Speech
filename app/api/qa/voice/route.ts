// GET /api/qa/voice: the coach's words as speech, in a natural voice (AssemblyAI text-to-speech), as an MP3.
//   ?v=<voice>&what=question&round=<id>&i=<n>   a question of your own round
//   ?v=<voice>&what=reaction&answer=<id>        the coach's first words about your answer (saved as soon as written)
//   ?v=<voice>&what=model&answer=<id>           the model answer
//   ?v=<voice>&what=sample                      the voice preview
// Security: it only ever says text the server already has (your own rows, read through row level security, or the
// fixed preview line), never text sent in the request, so it can't be used to make speech of anything else on our
// bill. Each clip made is counted (lib/qa/voice-limits.ts); the browser keeps clips for a day, so replays are free.
// What's sent to AssemblyAI is only the coach's words, never anything you said aloud.
import { createAdminSupabase } from "@/lib/supabase-admin";
import { createServerSupabase } from "@/lib/supabase-server";
import { json, loadRound, UUID } from "@/lib/qa/server";
import { voiceAllowed } from "@/lib/qa/voice-limits";
import { isNaturalVoice, SAMPLE_TEXT } from "@/lib/qa/voices";
import { cleanText, MAX_REACTION_CHARS, readEvaluation } from "@/lib/qa/validate";

export const maxDuration = 30;
const TTS_URL = "https://tts.us.assemblyai.com/v1/speech";
const since = (hours: number) => new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();

export async function GET(request: Request) {
  const url = new URL(request.url);
  const voice = url.searchParams.get("v") ?? "", what = url.searchParams.get("what");
  if (!isNaturalVoice(voice)) return json({ error: "Unknown voice." }, 400);
  const key = process.env.ASSEMBLYAI_API_KEY;
  if (!key) return json({ error: "Natural voices aren't available right now." }, 503);
  const supabase = await createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return json({ error: "Please log in." }, 401);

  // the words to say, from our own records only
  let text = "";
  if (what === "sample") text = SAMPLE_TEXT;
  else if (what === "question") {
    const round = await loadRound(supabase, url.searchParams.get("round") ?? "");
    const i = Number(url.searchParams.get("i"));
    text = round && Number.isInteger(i) ? round.questions[i]?.text ?? "" : "";
  } else if (what === "reaction" || what === "model") {
    const answerId = url.searchParams.get("answer") ?? "";
    if (UUID.test(answerId)) {
      const { data } = await supabase.from("qa_answers").select("evaluation").eq("id", answerId).maybeSingle();
      const saved = data?.evaluation as Record<string, unknown> | null | undefined;
      // the reaction is saved before the rest of the reply is written, so it's read on its own here
      if (what === "reaction") text = typeof saved?.reaction === "string" ? cleanText(saved.reaction).slice(0, MAX_REACTION_CHARS) : "";
      else text = readEvaluation(saved)?.stronger ?? "";
    }
  }
  if (!text) return json({ error: "Nothing to say." }, 404);

  // count it first, then check (as lib/qa/usage.ts does), so many requests at once can't all slip under the limit
  const admin = createAdminSupabase();
  const { data: row, error } = await admin.from("qa_usage_log").insert({ user_id: user.id, kind: "voice" }).select("id").single();
  if (error || !row) return json({ error: "Natural voices aren't set up yet." }, 503); // before migration 0018
  const release = () => admin.from("qa_usage_log").delete().eq("id", row.id);
  const count = (hours: number, mine: boolean) => {
    const q = admin.from("qa_usage_log").select("id", { count: "exact", head: true }).eq("kind", "voice").gte("created_at", since(hours));
    return mine ? q.eq("user_id", user.id) : q;
  };
  const counts = await Promise.all([count(24, true), count(24, false), count(30 * 24, false)]);
  if (counts.some((c) => c.error || c.count === null) || !voiceAllowed({ mine: counts[0].count!, today: counts[1].count!, month: counts[2].count! })) {
    await release();
    return json({ error: "Natural voices are done for today. The coach will use your device's voice." }, 429);
  }

  const started = Date.now();
  const tts = await fetch(TTS_URL, {
    method: "POST",
    headers: { authorization: key, "content-type": "application/json" },
    body: JSON.stringify({ text, voice_id: voice, language: "english", encoding: "mp3", bit_rate: 48000, sample_rate: 24000, stream: true }),
    signal: AbortSignal.any([request.signal, AbortSignal.timeout(25_000)]),
  }).catch(() => null);
  if (!tts?.ok || !tts.body) {
    await release(); // nothing was made, so nothing is counted
    console.error(`Q&A voice failed: ${tts?.status ?? "no response"} ${tts ? (await tts.text().catch(() => "")).slice(0, 200) : ""}`);
    return json({ error: "The voice didn't load. The coach will use your device's voice." }, 502);
  }
  console.log(JSON.stringify({ qa: "voice", what, chars: text.length, firstByteMs: Date.now() - started })); // never the words
  return new Response(tts.body, {
    headers: { "content-type": "audio/mpeg", "cache-control": "private, max-age=86400", "x-content-type-options": "nosniff" },
  });
}
