"use client"; // asks the server how many runs are left, again after every run
// "17 of 20 runs left today" with a bar, on Record, Impromptu and Upload. At the limit it becomes a message: why,
// when the next run opens, and how a donation helps. Recording still works then: a take sent for feedback is saved first,
// so it can be analyzed later from History. If the count can't be loaded nothing shows: this never blocks anyone.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import { reducedMotion } from "@/components/motion";
import { buttonVariants } from "@/components/ui/button";
import { DONATE_URL } from "@/lib/donate";
import type { UsageLeft } from "@/lib/limits";
import { cn } from "@/lib/utils";

const CHANGED = "l2s:usage";
export const usageChanged = () => window.dispatchEvent(new Event(CHANGED)); // call after a run, or a refused one

// undefined while it's being counted (the bar keeps its place, so nothing below it jumps), null if that failed
export function useUsage(): UsageLeft | null | undefined {
  const [usage, setUsage] = useState<UsageLeft | null>();
  useEffect(() => {
    let gone = false;
    const load = async () => {
      try {
        const res = await fetch("/api/usage");
        if (!res.ok) throw new Error();
        const next: UsageLeft = await res.json();
        if (!gone) setUsage(next);
      } catch { if (!gone) setUsage((was) => was ?? null); } // offline: keep the last count
    };
    void load();
    window.addEventListener(CHANGED, load);
    return () => { gone = true; window.removeEventListener(CHANGED, load); };
  }, []);
  return usage;
}

// only the message, for places without room for the bar (a recording waiting for its feedback)
export function LimitNotice() {
  const usage = useUsage();
  return usage?.blocked ? <LimitReached usage={usage} saved /> : null;
}

export function RunsBar({ usage }: { usage: UsageLeft | undefined }) {
  if (!usage) return <div aria-hidden="true" className="min-h-24" />;
  const { left, limit } = usage;
  const low = left <= 3;
  return (
    <div>
      <p id="runs-left" className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-medium">Runs left today</span>
        <span className="tabular-nums"><span className="text-lg font-semibold">{left}</span> of {limit}</span>
      </p>
      <div role="progressbar" aria-labelledby="runs-left" aria-valuemin={0} aria-valuemax={limit} aria-valuenow={left} aria-valuetext={`${left} of ${limit} left`}
        className="mt-2 h-3 overflow-hidden rounded-full bg-foreground/10">
        <div className={cn("h-full origin-left rounded-full transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none", low ? "bg-highlight" : "bg-teal-mark")}
          style={{ transform: `translateX(${(left / limit) * 100 - 100}%)` }} />
      </div>
      <p className="mt-2 text-sm text-muted-foreground">Recordings and uploads both count. Each run comes back after 24 hours.</p>
    </div>
  );
}

const clockTime = (iso: string) => {
  const at = new Date(iso);
  const time = at.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  return at.toDateString() === new Date().toDateString() ? `today at ${time}` : `tomorrow at ${time}`;
};

// saved: this message is about a recording that's already in History
export function LimitReached({ usage: { blocked, limit, nextAt }, saved }: { usage: UsageLeft; saved?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  // it can appear above where they just pressed Get feedback, so bring it on screen
  useEffect(() => { box.current?.scrollIntoView({ block: "nearest", behavior: reducedMotion() ? "auto" : "smooth" }); }, []);
  return (
    <div ref={box} role="status" className="flow-root w-full scroll-mt-24 text-left text-base">
      <div className="bubble from-coach say bg-pair p-6 sm:p-8">
        <p className="text-xl font-semibold">
          {blocked === "you" ? `You've used all ${limit} of today's runs.` : blocked === "app-day" ? "Learn2Speech has used up today's free runs." : "Learn2Speech has used up this month's free runs."}
        </p>
        <p className="mt-2 max-w-[60ch]">
          {blocked === "you" ? (nextAt ? `Your next one opens ${clockTime(nextAt)}.` : "Your next one opens within 24 hours.")
            : blocked === "app-day" ? "Everyone shares one daily limit. Please try again tomorrow." : "Everyone shares one monthly limit. Please try again in a few days."}
          {" "}{saved ? "This recording is saved. Come back and press Try again to get its feedback."
            : "You can still record or upload now. Press the feedback button and it\u2019s saved in History, so you can get its feedback later."}
        </p>
        <p className="mt-2 max-w-[60ch]">Every run costs us a little money. {DONATE_URL ? "Donations let us raise the limit for everyone." : "With support, we can raise the limit for everyone."}</p>
        <Link href="/support" className={buttonVariants({ size: "lg", className: "mt-5 h-12 px-6" })}>
          <Heart /> {DONATE_URL ? "Donate to raise the limit" : "Help raise the limit"}
        </Link>
      </div>
    </div>
  );
}
