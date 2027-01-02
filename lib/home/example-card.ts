// The made-up card on the home page's "Try a sample" stop (components/home/sea/sandbox.tsx). Nothing typed there is sent
// or read: the card is a fixed example for each kind of speech, with the visitor's topic as its title.
// The pace targets are the app's real ones (lib/topic/speech-types.ts), so the example never promises something else.
import { SPEECH_TYPES, type SpeechType } from "@/lib/topic/speech-types";

export const MAX_EXAMPLE_TOPIC = 60;

type Example = { wpm: number; fillers: number; pauses: number; said: string; fix: string; tip: string; next: string };

const EXAMPLES = {
  persuasive: { wpm: 171, fillers: 6, pauses: 1, fix: "Slow down for your main reason", tip: "You rushed the part that matters most. Say it at half the speed, then stop for a second.", next: "Cut the two “um”s before your second reason.",
    said: "so um my main reason is that it costs less and uh it helps everyone and um we should start now" },
  informative: { wpm: 138, fillers: 9, pauses: 2, fix: "Pause instead of saying “um”", tip: "Most of your fillers come before a new fact. Take one quiet breath there instead.", next: "Say what each new word means the first time you use it.",
    said: "um there are three parts and uh the first one is um how it all started" },
  storytelling: { wpm: 142, fillers: 4, pauses: 0, fix: "Leave room after the big moment", tip: "You ran straight past the turning point. Count to two before you go on.", next: "Start with the moment, not the background.",
    said: "and then the door opened and um she was standing right there and then we all went home" },
  ceremonial: { wpm: 149, fillers: 5, pauses: 1, fix: "Take your time", tip: "This is a room that wants to smile. Slow down and let them react.", next: "End on one short line, then raise your glass.",
    said: "I have known them since um we were six and uh they have not changed at all" },
  presentation: { wpm: 166, fillers: 7, pauses: 1, fix: "Say your point first", tip: "Your main point came at the end. Open with it, then show why.", next: "Slow down when you move to a new part.",
    said: "so um I looked at a few things and uh some numbers and what I found is um it works" },
  debate: { wpm: 192, fillers: 3, pauses: 0, fix: "Slow down on your numbers", tip: "Judges couldn’t write that fast. Drop your speed each time you give a number.", next: "Name the point you’re answering before you answer it.",
    said: "they say it costs too much but um the number is forty percent lower and that answers their second point" },
} satisfies Partial<Record<SpeechType, Example>>;

export type ExampleType = keyof typeof EXAMPLES;
export const EXAMPLE_TYPES = Object.keys(EXAMPLES) as ExampleType[];

// short names that fit on a phone
export const EXAMPLE_LABELS: Record<ExampleType, string> = {
  persuasive: "Persuasive", informative: "Informative", storytelling: "Story", ceremonial: "Toast", presentation: "Presentation", debate: "Debate",
};

export function exampleCard(type: ExampleType, topic: string) {
  const { label, pace } = SPEECH_TYPES[type];
  const clean = topic.replace(/\s+/g, " ").trim().slice(0, MAX_EXAMPLE_TOPIC);
  return { ...EXAMPLES[type], title: clean || label, label, target: `${pace.low} to ${pace.high}` };
}
