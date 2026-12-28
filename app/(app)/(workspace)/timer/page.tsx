// /timer: speaker's time cards for a class or a practice partner. Open to everyone (no login), nothing saved.
// The clock and cards: components/timer/speech-timer.tsx and lib/timer.
import type { Metadata } from "next";
import PageHeader from "@/components/page-header";
import SpeechTimer from "@/components/timer/speech-timer";

export const metadata: Metadata = {
  title: "Speech timer",
  description: "A free speech timer with green, yellow and red time cards. Put it on a projector. No account needed.",
};

export default function TimerPage() {
  return (
    <main className="flex w-full flex-1 flex-col py-8 sm:py-10">
      <PageHeader title="Speech timer" description="Green, yellow and red cards for whoever is speaking. Nothing is saved." />
      <SpeechTimer />
    </main>
  );
}
