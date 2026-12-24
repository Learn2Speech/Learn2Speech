// Claude's replies and anything a person said are outside our control, so they are checked here before they are
// saved or shown. Nothing from a reply is kept unless it has exactly the shape we expect.
import type { Evaluation, Score } from "@/lib/qa/types";

export const MAX_QUESTION_CHARS = 220;
export const MAX_REACTION_CHARS = 260;
export const MAX_TIP_CHARS = 320;
export const MAX_STRONGER_WORDS = 60;
export const MAX_STRONGER_CHARS = 480;
export const MAX_TRANSCRIPT_CHARS = 4000; // the column's limit (migration 0017); 90 seconds is about 1,500 characters

// One line of plain text: no control characters, no angle brackets (they could look like the tags our prompts use
// to fence off untrusted text), single spaces.
export function cleanText(text: string): string {
  return text.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, " ").replace(/[<>]/g, "").replace(/\s+/g, " ").trim();
}
export const wordCount = (text: string) => (text.trim() ? text.trim().split(/\s+/).length : 0);

const isScore = (x: unknown): x is Score => x === "strong" || x === "okay" || x === "weak";

// The question call's reply: { questions: string[] }. Returns exactly `count` cleaned questions, or null.
// Fewer than asked for is a failure (a round that runs short would be confusing); extra ones are dropped.
export function parseQuestions(raw: string, count: number): string[] | null {
  let data: unknown;
  try { data = JSON.parse(raw); } catch { return null; }
  const list = (data as { questions?: unknown } | null)?.questions;
  if (!Array.isArray(list)) return null;
  const seen = new Set<string>();
  const questions: string[] = [];
  for (const item of list) {
    if (typeof item !== "string") continue;
    const text = cleanText(item);
    if (text.length < 8 || text.length > MAX_QUESTION_CHARS || seen.has(text.toLowerCase())) continue;
    seen.add(text.toLowerCase());
    questions.push(text);
    if (questions.length === count) return questions;
  }
  return null;
}

// The answer call's reply. Every field must be there with the right type; the long ones are cleaned and cut at a
// word if they run long (a reply that is a little long is still useful), the stronger answer to 60 words.
export function parseEvaluation(raw: string): Evaluation | null {
  let data: unknown;
  try { data = JSON.parse(raw); } catch { return null; }
  const d = data as Record<string, unknown> | null;
  if (typeof d !== "object" || d === null) return null;
  const { reaction, answered, support, clarity, tip, stronger } = d;
  if (typeof reaction !== "string" || typeof tip !== "string" || typeof stronger !== "string") return null;
  if (!isScore(answered) || !isScore(support) || !isScore(clarity)) return null;
  const r = cut(cleanText(reaction), MAX_REACTION_CHARS), t = cut(cleanText(tip), MAX_TIP_CHARS);
  const s = cut(wholeSentences(cleanText(stronger), MAX_STRONGER_WORDS), MAX_STRONGER_CHARS);
  if (!r || !t || !s) return null;
  return { reaction: r, answered, support, clarity, tip: t, stronger: s };
}

// A saved evaluation read back from the database (jsonb), checked the same way before it's shown
export function readEvaluation(x: unknown): Evaluation | null {
  if (typeof x !== "object" || x === null) return null;
  return parseEvaluation(JSON.stringify(x));
}

// Too long: keep the whole sentences that fit (the coach often runs a little over), so the answer never stops
// mid-sentence. Only when not even half the limit ends a sentence is it cut at a word with "...".
function wholeSentences(text: string, n: number): string {
  const words = text.split(" ");
  if (words.length <= n) return text;
  let end = -1;
  for (let i = 0; i < n; i++) if (/[.!?]["”’)]?$/.test(words[i])) end = i;
  return end + 1 >= n / 2 ? words.slice(0, end + 1).join(" ") : firstWords(text, n);
}
function firstWords(text: string, n: number): string {
  const words = text.split(" ");
  return words.length <= n ? text : `${words.slice(0, n).join(" ").replace(/[,;:]$/, "")}...`;
}
function cut(text: string, max: number): string {
  if (text.length <= max) return text;
  const at = text.lastIndexOf(" ", max - 3);
  return `${text.slice(0, at > max / 2 ? at : max - 3)}...`;
}
