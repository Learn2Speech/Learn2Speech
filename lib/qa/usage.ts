// Server only: counting and reserving Q&A usage in qa_usage_log (rules in lib/qa/limits.ts). A row is added
// FIRST and then counted, so many requests sent at once can't all read "0 used"; an over-limit row is removed.
import type { SupabaseClient } from "@supabase/supabase-js";
import { answerLimitMessage, qaLeft, roundLimitMessage, type QaLeft, type QaUsed } from "@/lib/qa/limits";

const since = (hours: number) => new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();

export async function countQaUsed(admin: SupabaseClient, userId: string): Promise<QaUsed | null> {
  const count = (kind: "round" | "answer", hours: number, mine: boolean) => {
    const q = admin.from("qa_usage_log").select("id", { count: "exact", head: true }).eq("kind", kind).gte("created_at", since(hours));
    return mine ? q.eq("user_id", userId) : q;
  };
  const results = await Promise.all([count("round", 24, true), count("answer", 24, true), count("round", 24, false), count("answer", 24, false), count("answer", 30 * 24, false)]);
  if (results.some((r) => r.error || r.count === null)) return null;
  const [myRounds, myAnswers, roundsToday, answersToday, answersMonth] = results.map((r) => r.count!);
  return { myRounds, myAnswers, roundsToday, answersToday, answersMonth };
}

export async function qaLeftFor(admin: SupabaseClient, userId: string): Promise<QaLeft | null> {
  const used = await countQaUsed(admin, userId);
  return used ? qaLeft(used) : null;
}

type Reserved = { ok: true; ids: string[] } | { ok: false; status: number; error: string };

// Reserve `n` rows of one kind. Over the limit (or unable to count): nothing is kept.
export async function reserve(admin: SupabaseClient, userId: string, kind: "round" | "answer", n = 1): Promise<Reserved> {
  const { data, error } = await admin.from("qa_usage_log").insert(Array.from({ length: n }, () => ({ user_id: userId, kind }))).select("id");
  if (error || !data) return { ok: false, status: 500, error: "Could not check your daily limit. Please try again." };
  const ids = data.map((r) => r.id as string);
  const used = await countQaUsed(admin, userId);
  const message = !used ? "Could not check your daily limit. Please try again."
    : kind === "round" ? roundLimitMessage(used) : answerLimitMessage(used);
  if (message) {
    await release(admin, ids);
    return { ok: false, status: used ? 429 : 500, error: message };
  }
  return { ok: true, ids };
}

// Extra rows after the fact (an overlong clip, lib/qa/limits.ts billableAnswers). Not checked: it was already paid.
export async function addUsage(admin: SupabaseClient, userId: string, kind: "round" | "answer", n: number) {
  if (n > 0) await admin.from("qa_usage_log").insert(Array.from({ length: n }, () => ({ user_id: userId, kind })));
}

export async function release(admin: SupabaseClient, ids: string[]) {
  if (ids.length) await admin.from("qa_usage_log").delete().in("id", ids);
}
