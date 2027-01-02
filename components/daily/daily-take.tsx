"use client";
// Topic of the day on a results page (lib/daily/daily-topic.ts). Shows only when this impromptu run was on its
// day's topic, by the browser's own calendar. The first take that day gets the score grid, a Share button that
// copies it, and the daily streak; a later take says it's practice and links to the one that counts.
import Link from "next/link";
import { useState } from "react";
import { CalendarDays, Check, Copy } from "lucide-react";
import { playSound } from "@/components/ui-sounds";
import { Button } from "@/components/ui/button";
import IconSwap from "@/components/ui/icon-swap";
import { useToday } from "@/components/daily/use-today";
import { dailyStreak, dailyTopic, dayNumber, firstTakes, shareText, type Square, type Take } from "@/lib/daily/daily-topic";
import { cn } from "@/lib/utils";

const TONE: Record<Square["rating"]["tone"], { box: string; word: string }> = {
  good: { box: "bg-green-700 dark:bg-green-500", word: "Good" },
  okay: { box: "bg-amber-500 dark:bg-amber-400", word: "Okay" },
  bad: { box: "bg-red-700 dark:bg-red-500", word: "Needs work" },
};

export default function DailyTake({ id, topic, createdAt, squares, takes }: {
  id: string; topic: string; createdAt: string; squares: Square[];
  takes: Take[]; // this person's finished impromptu runs on daily topics (their own rows only)
}) {
  const today = useToday();
  const [copied, setCopied] = useState<"idle" | "copied" | "failed">("idle");
  const day = today === null ? null : dayNumber(createdAt); // waits for the browser, which knows the time zone
  if (day === null || topic !== dailyTopic(day)) return null;
  const firstId = firstTakes(takes).get(day);
  const counted = firstId === id;
  const streak = today === null ? 0 : dailyStreak(takes, today);

  const text = shareText(day, squares);
  // phones: the system share sheet (Messages, WhatsApp...); elsewhere, or if that's closed without sharing,
  // the clipboard; if the browser blocks that too, the text is shown below to copy by hand
  async function share() {
    if (navigator.share && matchMedia("(pointer: coarse)").matches) {
      try { await navigator.share({ text }); return; } catch (e) { if ((e as Error).name === "AbortError") return; }
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopied("copied");
      playSound("success");
      setTimeout(() => setCopied("idle"), 2500);
    } catch {
      setCopied("failed");
    }
  }

  return (
    <section aria-labelledby="daily-take" className="mb-10 rounded-[1.75rem] bg-accent p-6 sm:p-8 print:hidden">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 id="daily-take" className="flex items-center gap-2 text-xl font-semibold">
            <CalendarDays className="size-5" aria-hidden="true" /> Topic of the day · #{day}
          </h2>
          <p className="mt-1 text-muted-foreground">
            {counted
              ? streak > 1 ? `${streak} days in a row. A new topic comes at midnight.` : "A new topic comes at midnight."
              : "This was a practice take: only your first take of the day goes on the grid."}
          </p>
        </div>
        {counted ? (
          <Button variant="outline" onClick={share} className="h-12 bg-background px-6 text-base">
            <IconSwap swapped={copied === "copied"} from={Copy} to={Check} />
            <span aria-live="polite">{copied === "copied" ? "Copied" : "Share your grid"}</span>
          </Button>
        ) : firstId ? (
          <Link href={`/history/${firstId}`} className="font-medium underline underline-offset-4">See the take that counts</Link>
        ) : null}
      </div>
      {counted && (
        <>
          <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {squares.map((s) => (
              <li key={s.label} className="flex items-center gap-3 rounded-2xl bg-background p-3">
                <span aria-hidden="true" className={cn("size-8 shrink-0 rounded-lg", TONE[s.rating.tone].box)} />
                <span className="min-w-0">
                  <span className="block font-semibold">{s.label}</span>
                  <span className="block text-sm text-muted-foreground">{s.rating.label}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-muted-foreground">
            Share copies the coloured squares and a link to today&apos;s topic. Never your words, audio or name.
          </p>
          {copied === "failed" && (
            <div role="alert" className="mt-4">
              <label htmlFor="daily-share-text" className="text-sm font-medium">Your browser blocked copying. Select this and copy it:</label>
              <textarea id="daily-share-text" readOnly value={text} rows={2} onFocus={(e) => e.currentTarget.select()}
                className="mt-2 w-full resize-none rounded-2xl border bg-background p-3 font-medium" />
            </div>
          )}
        </>
      )}
    </section>
  );
}
