// Claude's replies and anything a person said are outside our control, so they are checked here before they are
// saved or shown. Nothing from a reply is kept unless it has exactly the shape we expect.
import { CHECKS, INTERVIEW_CHECKS, type Check, type Evaluation, type ModelAnswer, type Score } from "@/lib/qa/types";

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

export const MAX_LINE_CHARS = 240; // went well, better, next step, each model part
export const MAX_SAID_CHARS = 140;

const line = (x: unknown, max = MAX_LINE_CHARS) => (typeof x === "string" ? cut(cleanText(x), max) : "");
// letters and digits only, for checking a quote really comes from the transcript
const bare = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

// One kind's full set of checks (speech or interview), or nothing
function readChecklist(x: unknown): Partial<Record<Check, boolean>> | undefined {
  if (typeof x !== "object" || x === null) return undefined;
  const c = x as Record<string, unknown>;
  const set = [CHECKS, INTERVIEW_CHECKS].find((list) => list.every(({ key }) => typeof c[key] === "boolean"));
  return set ? Object.fromEntries(set.map(({ key }) => [key, c[key] as boolean])) : undefined;
}

// The core every evaluation needs (old saved ones too): reaction, three scores, tip, stronger
function core(reaction: unknown, answered: unknown, support: unknown, clarity: unknown, tip: unknown): Omit<Evaluation, "stronger"> | null {
  if (!isScore(answered) || !isScore(support) || !isScore(clarity)) return null;
  const r = line(reaction, MAX_REACTION_CHARS), t = line(tip, MAX_TIP_CHARS);
  if (!r || !t) return null;
  return { reaction: r, answered, support, clarity, tip: t };
}

// The answer call's reply (Claude's field names, lib/qa/prompts.ts). The core must be there with the right types;
// the rest is kept only when it checks out. Long text is cut at a word (a reply that's a little long is still
// useful). `said` must really be words from the transcript, or the "say it better" pair is dropped.
export function parseEvaluation(raw: string, transcript?: string): Evaluation | null {
  let data: unknown;
  try { data = JSON.parse(raw); } catch { return null; }
  const d = data as Record<string, unknown> | null;
  if (typeof d !== "object" || d === null) return null;
  const base = core(d.reaction, d.answered, d.support, d.clarity, d.tip);
  if (!base) return null;
  const model: ModelAnswer = { point: line(d.model_point), reason: line(d.model_reason), example: line(d.model_example), close: line(d.model_close) };
  const hasModel = Boolean(model.point && model.reason && model.example && model.close);
  // replies from before the model answer had parts send one paragraph
  const stronger = hasModel ? [model.point, model.reason, model.example, model.close].join(" ")
    : typeof d.stronger === "string" ? cut(wholeSentences(cleanText(d.stronger), MAX_STRONGER_WORDS), MAX_STRONGER_CHARS) : "";
  if (!stronger) return null;
  const evaluation: Evaluation = { ...base, stronger };
  const checklist = readChecklist(d.checklist);
  if (checklist) evaluation.checklist = checklist;
  const wentWell = line(d.went_well);
  if (wentWell) evaluation.wentWell = wentWell;
  const said = line(d.said, MAX_SAID_CHARS), better = line(d.better);
  if (said && better && bare(said).length >= 3 && (transcript === undefined || bare(transcript).includes(bare(said)))) evaluation.fixLine = { said, better };
  if (hasModel) evaluation.model = model;
  const next = line(d.next_step);
  if (next) evaluation.next = next;
  return evaluation;
}

// A saved evaluation read back from the database (jsonb, our own field names), checked again before it's shown
export function readEvaluation(x: unknown): Evaluation | null {
  if (typeof x !== "object" || x === null) return null;
  const d = x as Record<string, unknown>;
  const base = core(d.reaction, d.answered, d.support, d.clarity, d.tip);
  const stronger = line(d.stronger, 1100);
  if (!base || !stronger) return null;
  const evaluation: Evaluation = { ...base, stronger };
  const checklist = readChecklist(d.checklist);
  if (checklist) evaluation.checklist = checklist;
  const wentWell = line(d.wentWell);
  if (wentWell) evaluation.wentWell = wentWell;
  const f = d.fixLine as Record<string, unknown> | null | undefined;
  const said = line(f?.said, MAX_SAID_CHARS), better = line(f?.better);
  if (said && better) evaluation.fixLine = { said, better };
  const m = d.model as Record<string, unknown> | null | undefined;
  const model: ModelAnswer = { point: line(m?.point), reason: line(m?.reason), example: line(m?.example), close: line(m?.close) };
  if (model.point && model.reason && model.example && model.close) evaluation.model = model;
  const next = line(d.next);
  if (next) evaluation.next = next;
  return evaluation;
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
