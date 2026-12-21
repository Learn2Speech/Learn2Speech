// Every topic a Contact message can be sorted into. reply: "auto" gets a fixed template from the team Gmail
// (docs/gmail-auto-reply.gs, which must hold one template per "auto" topic; a test checks this).
// reply: "person" gets no automatic reply: it reaches the inbox as ACTION NEEDED.
// about: what the topic covers, shown to Claude, which only picks a topic and never writes a reply.
import { createHmac } from "node:crypto";

export const TOPICS = {
  praise: { label: "Praise", reply: "auto", about: "thanks or likes the app, asks for nothing" },
  idea: { label: "Feature idea", reply: "auto", about: "asks for something new or changed" },
  dislike: { label: "Something they dislike", reply: "auto", about: "calm criticism, confusing or annoying parts" },
  accuracy: { label: "Results seem wrong", reply: "auto", about: "transcript, scores, filler count or AI tips look inaccurate" },
  bug_recording: { label: "Recording problem", reply: "auto", about: "microphone, camera or the Record page doesn't work" },
  bug_upload: { label: "Upload problem", reply: "auto", about: "uploading a file fails" },
  bug_results: { label: "Results not loading", reply: "auto", about: "analysis is stuck, fails or never appears" },
  bug_display: { label: "Looks broken", reply: "auto", about: "layout, buttons or text look wrong on a device" },
  bug_slow: { label: "Slow", reply: "auto", about: "the site is slow or freezes" },
  bug_other: { label: "Other problem", reply: "auto", about: "any other everyday bug" },
  question_howto: { label: "How-to question", reply: "auto", about: "how to use a feature" },
  question_general: { label: "General question", reply: "auto", about: "simple curiosity about the app" },
  feedback_other: { label: "Other feedback", reply: "auto", about: "ordinary feedback that fits nothing above" },
  login: { label: "Can't log in", reply: "person", about: "locked out, sign-up code or password trouble" },
  lost_data: { label: "Lost recordings", reply: "person", about: "recordings, results or history disappeared" },
  privacy: { label: "Privacy or deletion", reply: "person", about: "personal data, deleting an account, a child under 13" },
  security: { label: "Security", reply: "person", about: "a hacked account, a security hole, seeing someone else's data" },
  safety: { label: "Safety", reply: "person", about: "someone may be in danger, threats, self-harm, harassment" },
  legal: { label: "Legal or copyright", reply: "person", about: "copyright, legal claims, terms" },
  accessibility: { label: "Accessibility", reply: "person", about: "a disability makes the app hard to use" },
  sponsoring: { label: "Sponsoring or partnership", reply: "person", about: "sponsoring, donations, schools, press, working together" },
  upset: { label: "Upset user", reply: "person", about: "angry, or already contacted us and got no help" },
  other: { label: "Needs a person", reply: "person", about: "anything urgent, unclear, or needing a specific answer only the team can give" },
} as const satisfies Record<string, { label: string; reply: "auto" | "person"; about: string }>;

export type Topic = keyof typeof TOPICS;

export function isTopic(x: unknown): x is Topic {
  return typeof x === "string" && Object.hasOwn(TOPICS, x);
}

// Sensitive wording always goes to a person, whatever Claude picked. Better one extra alert than a canned reply to these.
const SENSITIVE = /\b(suicid\w*|self[- ]?harm\w*|kill (?:my|him|her|them)sel\w+|kill me|threat(?:en\w*)?|abus(?:e|ed|ive)|lawyers?|attorney|lawsuit|sue|legal action|copyright\w*|gdpr|ccpa|privacy|personal (?:data|info\w*)|hack(?:ed|er|ers)|data breach|vulnerability|refund|under (?:13|thirteen)|(?:delete|remove|close|erase) (?:my|our|his|her|their) (?:\w+ )?(?:account|data|info\w*))\b/i;

export function routeTopic(kind: string, message: string, picked: unknown): Topic {
  if (kind === "Sponsoring") return "sponsoring";
  const topic = isTopic(picked) ? picked : "other";
  return TOPICS[topic].reply === "auto" && SENSITIVE.test(message) ? "other" : topic;
}

// Proves to the Gmail script that our server chose this topic for this address, so a forged email can't make the
// team Gmail write to strangers. null (nothing is auto-answered) until FEEDBACK_REPLY_SECRET is set, 32+ characters.
export function signReply(id: string, topic: Topic, email: string): string | null {
  const secret = process.env.FEEDBACK_REPLY_SECRET;
  if (!secret || secret.length < 32) return null;
  return createHmac("sha256", secret).update(`${id}|${topic}|${email.toLowerCase()}`).digest("base64");
}
