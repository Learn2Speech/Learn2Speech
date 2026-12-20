// GET /api/recordings/<id>/audio: a short-lived link to play your own recording on its results page.
// Only for the logged-in owner: Row Level Security only returns your own row, and the storage rules only sign
// files inside your own folder. Nothing permanent or public: the link stops working after LINK_SECONDS, and the
// page asks for a new one when it expires (components/results/use-recording-audio.ts).
import { createServerSupabase } from "@/lib/supabase-server";
import { audioType } from "@/lib/transcript-tools";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LINK_SECONDS = 15 * 60;
const NO_STORE = { "Cache-Control": "private, no-store" };

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return Response.json({ error: "Recording not found." }, { status: 404, headers: NO_STORE });
  const supabase = await createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Please log in again." }, { status: 401, headers: NO_STORE });

  // RLS already limits this to the user's rows; the user_id check is a second lock
  const { data: row } = await supabase.from("recordings").select("file_path").eq("id", id).eq("user_id", user.id).maybeSingle();
  if (!row) return Response.json({ error: "Recording not found." }, { status: 404, headers: NO_STORE });

  // fails when the file is gone (deleted, or never uploaded): the page then hides the player
  const { data, error } = await supabase.storage.from("recordings").createSignedUrl(row.file_path as string, LINK_SECONDS);
  if (error || !data?.signedUrl) return Response.json({ error: "audio_missing" }, { status: 404, headers: NO_STORE });

  const type = audioType(row.file_path as string);
  return Response.json({ url: data.signedUrl, expiresIn: LINK_SECONDS, mime: type.mime, label: type.label }, { headers: NO_STORE });
}
