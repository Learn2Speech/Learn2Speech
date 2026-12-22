// The weekly feedback recap (app/api/cron/feedback-recap): groups the last 30 days by topic and puts what the
// most different people bring up first. Counting only, no AI; the AI part (summarize.ts) goes on top.
// Messages that need a person are only counted: the team answers those in Gmail.
import { isTopic, TOPICS, type Topic } from "@/lib/contact/topics";

export const RECAP_DAYS = 30;
export type FeedbackRow = { id: string; user_id: string; topic: string | null; message: string; junk: boolean; emailed: boolean; created_at: string };

const quote = (row: FeedbackRow) => {
  const text = row.message.replace(/\s+/g, " ");
  return `  - "${text.length > 160 ? `${text.slice(0, 160)}...` : text}" (#${row.id.slice(0, 8)})`;
};

// The messages the summary and the lists below may use: real ones with an everyday topic
export const everyday = (rows: FeedbackRow[]) => rows.filter((r) => !r.junk && isTopic(r.topic) && TOPICS[r.topic].reply === "auto");

// rows: newest first. summary: the AI part, if there is one
export function feedbackRecap(rows: FeedbackRow[], now: Date, summary = ""): { subject: string; text: string } {
  const weekAgo = now.getTime() - 7 * 86_400_000;
  const isNew = (r: FeedbackRow) => new Date(r.created_at).getTime() >= weekAgo;
  const real = rows.filter((r) => !r.junk);
  const groups = new Map<string, FeedbackRow[]>();
  for (const row of everyday(rows)) {
    const label = TOPICS[row.topic as Topic].label;
    groups.set(label, [...(groups.get(label) ?? []), row]);
  }
  const ranked = [...groups].map(([label, list]) => ({ label, list, people: new Set(list.map((r) => r.user_id)).size, fresh: list.filter(isNew).length }))
    .sort((a, b) => b.people - a.people || b.list.length - a.list.length || b.fresh - a.fresh);
  const show = (g: (typeof ranked)[number]) =>
    `${g.label}: ${g.people} ${g.people === 1 ? "person" : "people"}, ${g.list.length} in ${RECAP_DAYS} days, ${g.fresh} new this week\n${g.list.slice(0, 5).map(quote).join("\n")}`;

  const fresh = real.filter(isNew);
  const person = fresh.filter((r) => !isTopic(r.topic) || TOPICS[r.topic].reply === "person");
  const failed = fresh.filter((r) => !r.emailed);
  const junk = rows.filter((r) => r.junk && isNew(r));
  const section = (title: string, lines: string[]) => (lines.length ? `${title}\n\n${lines.join("\n\n")}` : "");
  const list = (items: FeedbackRow[]) => (items.length ? [items.slice(0, 20).map(quote).join("\n")] : []);

  const text = [
    `${fresh.length} new ${fresh.length === 1 ? "message" : "messages"} this week, ${real.length} in the last ${RECAP_DAYS} days.`,
    section("NEVER REACHED THE INBOX (the email failed, please read)", list(failed)),
    person.length ? `ACTION NEEDED this week: ${person.length}. Check in Gmail that each one got a reply.` : "",
    summary,
    section("REPEATING: more than one person, most common first", ranked.filter((g) => g.people > 1).map(show)),
    section("MENTIONED BY ONE PERSON", ranked.filter((g) => g.people === 1).map(show)),
    section("MARKED AS JUNK THIS WEEK (in case one is real)", list(junk)),
  ].filter(Boolean).join("\n\n----------\n\n");
  return { subject: `Learn2Speech feedback recap: ${fresh.length} new this week`, text };
}
