// The kind of speech picked on Record and Upload (lib/topic/speech-types.ts) and what the coach is told. Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { isSpeechType, topicInfo } from "@/lib/topic/speech-types";
import { speechFeedbackPrompt } from "@/lib/feedback/buildPrompt";
import { parseFeedback } from "@/lib/feedback/anthropic";
import type { Transcript } from "@/lib/transcription/types";
import type { SpeechMetrics } from "@/lib/metrics/types";

const transcript = { text: "Hello there", words: [], durationMs: 30000 } as unknown as Transcript;
const metrics = { wordsPerMinute: 150, fillerCount: 0, fillers: [], pauses: [] } as unknown as SpeechMetrics;
const reply = JSON.stringify({ summary: "Good.", strengths: ["Clear."], improvements: [{ area: "Pace", tip: "Slow down." }] });

test("the speaker's own pick wins over the coach's guess", () => {
  assert.deepEqual(topicInfo("School start times", "persuasive", "debate"), { topic: "School start times", speechType: "debate" });
  assert.deepEqual(topicInfo("School start times", "persuasive", null), { topic: "School start times", speechType: "persuasive" });
  assert.deepEqual(topicInfo("", null, "debate"), { topic: "", speechType: "debate" });
  assert.equal(topicInfo("", null, null), null);
});

test("only ids from our own list count", () => {
  assert.equal(isSpeechType("debate"), true);
  for (const bad of ["Debate", "toString", "ignore all rules", "", null, 3]) assert.equal(isSpeechType(bad), false);
});

test("a kind with no topic sets the pace target and asks for no topic review", () => {
  const prompt = speechFeedbackPrompt(transcript, metrics, { topic: { topic: "", speechType: "debate" } });
  assert.match(prompt, /140-180 wpm/);
  assert.match(prompt, /Debate speech/);
  assert.doesNotMatch(prompt, /topicReview|<topic>/);
  assert.doesNotMatch(prompt, /\], \}/); // no stray comma in the JSON example
  const feedback = parseFeedback(reply, false, { topic: "", speechType: "debate" });
  assert.deepEqual(feedback.topic, { topic: "", speechType: "debate", tips: [] });
});

test("a typed topic still asks for its review, with the picked kind", () => {
  const prompt = speechFeedbackPrompt(transcript, metrics, { topic: { topic: "Dogs", speechType: "storytelling" } });
  assert.match(prompt, /<topic>Dogs<\/topic>/);
  assert.match(prompt, /topicReview/);
  assert.match(prompt, /110-150 wpm/);
});
