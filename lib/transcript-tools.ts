// Transcript tools on the results page (components/results/transcript-view.tsx): which word is playing, search,
// and the downloaded .txt file. Pure functions, so the tests can check them without a browser.
import type { TranscriptWord } from "@/lib/transcription/types";

// The audio type for a stored file, from its ending (lib/build-audio-path.ts keeps the uploaded file's ending).
// The browser is asked whether it can play that type before the player is shown.
const TYPES: Record<string, { mime: string; label: string }> = {
  mp3: { mime: "audio/mpeg", label: "MP3" },
  wav: { mime: "audio/wav", label: "WAV" },
  m4a: { mime: "audio/mp4", label: "M4A" },
  mp4: { mime: "audio/mp4", label: "MP4" },
  webm: { mime: "audio/webm", label: "WebM" },
};
export function audioType(filePath: string): { mime: string; label: string } {
  const ending = (filePath.split(".").pop() ?? "").toLowerCase();
  return TYPES[ending] ?? { mime: "", label: ending.toUpperCase() || "this" };
}

// The word being said at `ms`: the last word that started at or before it (binary search, so it stays fast for
// 700+ words at 60 checks a second). -1 before the first word. Between two words, the earlier one stays lit.
export function wordAt(words: TranscriptWord[], ms: number): number {
  let low = 0, high = words.length - 1, found = -1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    if (words[mid].start <= ms) { found = mid; low = mid + 1; } else high = mid - 1;
  }
  return found;
}

// lowercase, no punctuation (apostrophes kept: "don't"), so "Sleep," matches "sleep"
export const normaliseWord = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}']/gu, "");

export type Match = { first: number; length: number }; // word indexes

// Finds a search in the words. One word matches any word containing it ("sleep" finds "sleeping"). Several
// words match in a row: every word but the last exactly, the last from its start, so results grow as you type.
export function findMatches(words: TranscriptWord[], query: string): Match[] {
  const parts = query.split(/\s+/).map(normaliseWord).filter(Boolean);
  if (parts.length === 0) return [];
  const norm = words.map((w) => normaliseWord(w.text));
  const matches: Match[] = [];
  for (let i = 0; i + parts.length <= norm.length; i++) {
    const ok = parts.length === 1
      ? norm[i].includes(parts[0])
      : parts.every((p, j) => (j === parts.length - 1 ? norm[i + j].startsWith(p) : norm[i + j] === p));
    if (ok) { matches.push({ first: i, length: parts.length }); if (parts.length > 1) i += parts.length - 1; }
  }
  return matches;
}

// "1:05"
export function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

// The downloaded file: a short header, then the transcript as plain text. Windows line endings, so it opens
// cleanly in Notepad as well as everywhere else.
export function transcriptFileText(text: string, name: string | undefined, createdAt: string | undefined, durationMs: number): string {
  const lines = [name ? `${name}` : "Transcript"];
  const details = [
    createdAt && new Date(createdAt).toLocaleDateString(undefined, { dateStyle: "long" }),
    durationMs > 0 && `${clock(durationMs / 1000)} long`,
  ].filter(Boolean).join(", ");
  if (details) lines.push(details);
  lines.push("Transcript from Learn2Speech", "", text.trim(), "");
  return lines.join("\r\n");
}

// A safe file name: letters, digits, spaces, dashes and underscores only, at most 60 characters
export function transcriptFileName(name: string | undefined): string {
  const base = (name ?? "").replace(/\.[a-z0-9]{2,5}$/i, "").replace(/[^\p{L}\p{N} _-]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, 60).trim();
  return `${base || "transcript"} - transcript.txt`;
}
