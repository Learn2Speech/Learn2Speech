// /how-to-stop-saying-um: a plain advice page for people searching for help, which ends by offering the app.
// Keep what it says about the app true to lib/metrics (which words count, how long a pause is).
import type { Metadata } from "next";
import Link from "next/link";
import ReadingPage from "@/components/reading-page";
import { buttonVariants } from "@/components/ui/button";
import { FILLERS_GOOD, FILLERS_HIGH } from "@/lib/metrics/filler-rate";

export const metadata: Metadata = {
  title: "How to stop saying um",
  description: "Why you say um and uh when you speak, what to do instead, and a short drill you can try today to use fewer filler words.",
  alternates: { canonical: "/how-to-stop-saying-um" },
};

const SECTIONS = [
  {
    heading: "Why you say um",
    body: "Um and uh fill the gap while you think of what comes next. Everyone does it. It tends to show up when you start a sentence, move to a new idea or look for a word, so those are the places to work on.",
  },
  {
    heading: "Pause instead",
    body: "When you feel an um coming, close your mouth, take a short silent breath, then carry on. The silence feels much longer to you than to your listeners. Half a second to a second is plenty: Learn2Speech marks a pause as long only when it is over a second.",
  },
  {
    heading: "Before you speak",
    points: [
      "Learn your first sentence by heart, so you don't start on an um.",
      "Know the one sentence that takes you from each idea to the next.",
      "Practice from a few short notes instead of memorizing every word. If you lose your place in a memorized speech, it's harder to find your way back.",
      "Slow down a little. It gives you time to think of the next words.",
    ],
  },
  {
    heading: "A drill to try today",
    points: [
      "Record yourself speaking for one minute about something you know well.",
      "Listen back and note where each um or uh is.",
      "Say just those sentences again, with a silent breath where the um was.",
      "Record the whole minute again and compare the two.",
      "Do it again on another day. A habit takes more than one try to change.",
    ],
  },
  {
    heading: "How many is too many?",
    body: `There is no exact line. Our rule of thumb: up to ${FILLERS_GOOD} fillers a minute is few, up to ${FILLERS_HIGH} is some, and more than that is worth working on. You don't need to reach zero.`,
  },
  {
    heading: "Let the app count them",
    body: "Listening back and counting takes a while. Learn2Speech does it for you: it counts um, uh, hmm, eh, err and ah, and shows where each one happened. It doesn't count words like “like” or “you know”. Speak for at least 30 seconds to get a number per minute.",
  },
];

export default function StopSayingUmPage() {
  return (
    <ReadingPage title="How to stop saying um" updated="Pause silently instead, and practice the places where ums slip in." sections={SECTIONS} tipPage="/how-to-stop-saying-um">
      <Link href="/record" prefetch={false} className={buttonVariants({ size: "lg", className: "h-12 px-6 text-base" })}>Record a speech</Link>
      <span className="mt-4 block">
        Recording needs a free account. Without one, you can{" "}
        <Link href="/demo" className="font-medium text-foreground underline underline-offset-4">see a sample result</Link>. Or read{" "}
        <Link href="/tips" className="font-medium text-foreground underline underline-offset-4">more speaking tips</Link>.
      </span>
    </ReadingPage>
  );
}
