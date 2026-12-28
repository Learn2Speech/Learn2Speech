// "Download your data" (Settings): one .zip with a folder per recording (the audio and its results as plain text) and
// data.json, which holds everything. Built in the browser from what this login may read, so it can only be your own.
import type { SupabaseClient } from "@supabase/supabase-js";
import { BEST_KEY, readBest } from "@/lib/game/no-um";
import { formatRate, fillersPerMinute, rateMs } from "@/lib/metrics/filler-rate";
import type { Recording } from "@/lib/recording-types";
import { clock } from "@/lib/transcript-tools";
import { Zip } from "@/lib/download/zip";

const PAGE = 100;

// "2026-12-22 My speech", then "2026-12-22 My speech (2)". Only characters every computer accepts in a folder name.
export function folderName(row: Pick<Recording, "original_name" | "created_at">, taken: Set<string>): string {
  const day = new Date(row.created_at).toLocaleDateString("en-CA"); // year-month-day
  const clean = row.original_name.replace(/\.[a-z0-9]{2,5}$/i, "").replace(/[^\p{L}\p{M}\p{N} _-]+/gu, " ").replace(/\s+/g, " ").trim();
  const base = `${day} ${[...clean].slice(0, 60).join("").trim() || "Recording"}`;
  let name = base;
  for (let n = 2; taken.has(name.toLowerCase()); n++) name = `${base} (${n})`;
  taken.add(name.toLowerCase()); // Windows and Mac treat "Take" and "take" as the same folder
  return name;
}

export function resultsText(row: Recording): string {
  const { metrics, feedback, transcript } = row;
  const lines = [row.original_name, `Recorded ${new Date(row.created_at).toLocaleString(undefined, { dateStyle: "long", timeStyle: "short" })}`];
  const list = (title: string, items: string[] | undefined) => { if (items?.length) lines.push("", title, ...items.map((item) => `- ${item}`)); };
  if (row.duration_ms) lines.push(`Length: ${clock(row.duration_ms / 1000)}`);
  const topic = row.topic ?? feedback?.topic?.topic;
  if (topic) lines.push(`Topic: ${topic}`);
  if (row.status !== "done") lines.push("", row.error_message ? `No results: ${row.error_message}` : "This recording has no results yet.");
  if (metrics) {
    const rate = fillersPerMinute(metrics.fillerCount, rateMs(metrics, row.duration_ms ?? 0));
    lines.push("", "Measurements", `- ${metrics.wordsPerMinute} words a minute`,
      `- ${metrics.fillerCount} filler words${rate === null ? "" : ` (${formatRate(rate)} a minute)`}`, `- ${metrics.pauses.length} long pauses`);
  }
  if (feedback) {
    lines.push("", "Summary", feedback.summary);
    list("What went well", feedback.strengths);
    list("What to work on", feedback.improvements.map((item) => `${item.area}: ${item.tip}`));
    if (feedback.impromptu) {
      const { onTopic, structure, timeUse } = feedback.impromptu;
      list("Impromptu", [`On topic: ${onTopic.rating}. ${onTopic.comment}`, `Structure: ${structure.rating}. ${structure.comment}`, `Use of time: ${timeUse.rating}. ${timeUse.comment}`]);
    }
    list("Tips for this topic", feedback.topic?.tips);
    list("Tips for this script", feedback.script?.tips);
    if (feedback.script) lines.push("", "Your script", feedback.script.text);
  }
  if (transcript) lines.push("", "Transcript", transcript.text);
  return lines.join("\r\n") + "\r\n"; // Windows line endings, so it opens cleanly in Notepad too
}

// Every recording of this account, a page at a time. Throws if any page fails: half a list must not look like all of it.
async function allRecordings(supabase: SupabaseClient): Promise<Recording[]> {
  const rows: Recording[] = [];
  while (true) {
    const { data, error } = await supabase.from("recordings").select("*").order("created_at", { ascending: false }).order("id").range(rows.length, rows.length + PAGE - 1);
    if (error) throw new Error("Couldn't load your recordings.");
    rows.push(...(data as Recording[]));
    if (data.length < PAGE) return rows;
  }
}

// Q&A practice (lib/qa): rounds, answers (text only: answer audio is never stored) and flagged questions
async function allQa(supabase: SupabaseClient) {
  const all = async (table: string) => {
    const rows: object[] = [];
    while (true) {
      const { data, error } = await supabase.from(table).select("*").order("created_at").order("id").range(rows.length, rows.length + PAGE - 1);
      if (error) throw new Error("Couldn't load your Q&A practice.");
      rows.push(...data);
      if (data.length < PAGE) return rows;
    }
  };
  const [rounds, answers, flagged] = await Promise.all([all("qa_rounds"), all("qa_answers"), all("qa_flags")]);
  return { rounds, answers, flagged };
}

// what only this browser knows: the No-um game best (lib/game/no-um.ts)
function thisBrowser() {
  try { return { no_um_best_seconds: readBest(localStorage.getItem(BEST_KEY)) || null }; } catch { return {}; }
}

// missing: the files that couldn't be downloaded (also listed inside the zip)
export async function buildDownload(supabase: SupabaseClient, onProgress: (done: number, total: number) => void): Promise<{ zip: Blob; missing: string[] }> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Couldn't check your login.");
  const rows = await allRecordings(supabase);
  const zip = new Zip(), taken = new Set<string>(), missing: string[] = [], now = new Date();
  const recordings: object[] = [];
  for (const [i, row] of rows.entries()) {
    onProgress(i, rows.length);
    const folder = folderName(row, taken), date = new Date(row.created_at);
    const files = [["recordings", row.file_path, "audio"], ["videos", row.video_path, "video"], ["videos", row.pose_path, "body-tracking"]] as const;
    for (const [bucket, path, label] of files) {
      if (!path) continue;
      const name = `${folder}/${label}.${path.split("/").pop()!.split(".").slice(1).join(".")}`;
      const { data } = await supabase.storage.from(bucket).download(path);
      if (data) await zip.add(name, data, date); else missing.push(name);
    }
    await zip.add(`${folder}/results.txt`, resultsText(row), date);
    recordings.push({ folder, ...row });
  }
  const account = { email: user.email, created_at: user.created_at, settings_and_goals: user.user_metadata };
  const questions = await allQa(supabase);
  await zip.add("data.json", JSON.stringify({ downloaded_at: now.toISOString(), account, recordings, questions, this_browser: thisBrowser() }, null, 2), now);
  if (missing.length) await zip.add("missing files.txt", `These files couldn't be downloaded:\r\n${missing.join("\r\n")}\r\n`, now);
  return { zip: zip.finish(), missing };
}
