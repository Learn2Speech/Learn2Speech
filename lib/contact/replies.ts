// The fixed automatic replies to Contact messages. replyFor takes only a topic, never the message, the sender's name
// or anything Claude wrote, so nothing a person types can change what we send: it is one of these texts or nothing.
import { TOPICS, type Topic } from "@/lib/contact/topics";

type AutoTopic = { [T in Topic]: (typeof TOPICS)[T]["reply"] extends "auto" ? T : never }[Topic];

// One per "auto" topic; the type check fails if one is missing
const TEMPLATES: Record<AutoTopic, string> = {
  praise: "Thank you for the kind words! We're glad you're using Learn2Speech, and we've shared your message with the team.",
  idea: "Thank you for the idea! We've saved it with the other suggestions we look at when deciding what to work on.",
  dislike: "Thank you for being honest with us. We've saved your feedback, and it helps us see what could be better.",
  accuracy: "Thank you for telling us your results didn't look right. Automatic results can make mistakes, and background noise can affect them. We've saved your message for the team.",
  bug_recording: "Sorry recording gave you trouble. We've saved your report. In the meantime, it can help to check that your browser is allowed to use the microphone, then refresh the page.",
  bug_upload: "Sorry your upload gave you trouble. We've saved your report. In the meantime, it can help to check your connection and try again, or try a different file.",
  bug_results: "Sorry your results gave you trouble. We've saved your report. In the meantime, it can help to wait a few minutes, refresh the page and try again.",
  bug_display: "Thank you for pointing out that something didn't look right. We've saved your report. Replying with your device and browser would help us find it.",
  bug_slow: "Sorry the site felt slow. We've saved your report. In the meantime, it can help to check your connection and refresh the page.",
  bug_other: "Thank you for reporting this, and sorry for the trouble. We've saved your report. Replying with your device, browser and what you were doing would help us find it.",
  question_howto: "Thank you for your question! The pages on our site explain how the main features work, so they're a good place to start. If that doesn't answer it, reply here and someone on the team will take a look.",
  question_general: "Thank you for your question! Our About page covers what Learn2Speech is and how it works. If that doesn't answer it, reply here and someone on the team will take a look.",
  feedback_other: "Thank you for writing to us! We've saved your message and shared it with the team.",
};

const isAuto = (topic: Topic): topic is AutoTopic => TOPICS[topic].reply === "auto";

// null: this topic needs a person
export function replyFor(topic: Topic): { subject: string; text: string } | null {
  if (!isAuto(topic)) return null;
  return {
    subject: "Thanks for contacting Learn2Speech",
    text: `Hi,\n\n${TEMPLATES[topic]}\n\nThis is an automatic reply. If you need more help, just reply to this email.\n\nThe Learn2Speech team`,
  };
}
