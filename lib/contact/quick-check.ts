// Contact page: the free, instant junk check on a feedback message. Runs in the browser (so the person hears
// about it before sending) and again in app/api/contact (so a changed browser can't skip it). It only catches
// what is clearly not a message: too short, keysmash, one word over and over. Anything subtler ("hi", random
// sentences, ads) goes to the Claude check in classify-feedback.ts.
import { looksMashed } from "@/lib/topic/check-topic";

export const FEEDBACK_KINDS = ["Feedback", "Report a problem", "Question", "Sponsoring"] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];
export const MAX_MESSAGE_LENGTH = 1500;
export const DAILY_FEEDBACK_LIMIT = 5;
// starts every message sent from the "Suggest a tip" form on /tips, so the team can tell them apart
export const TIP_PREFIX = "Speaking tip suggestion: ";

// null if the message passes, otherwise what to tell the person
export function quickFeedbackProblem(message: string): string | null {
  const words = message.match(/\p{L}+/gu) ?? [];
  if (words.length < 3) return "That's a bit short. Tell us a little more, in a sentence or two.";
  const latin = words.filter((w) => w.length >= 3 && /^[a-z]+$/i.test(w));
  if (latin.length > 0 && latin.filter(looksMashed).length / latin.length > 0.5) {
    return "That looks like random letters. Tell us what you liked, what went wrong, or what you'd change.";
  }
  if (new Set(words.map((w) => w.toLowerCase())).size < 3) {
    return "That repeats the same words. Tell us what you liked, what went wrong, or what you'd change.";
  }
  return null;
}
