"use client";
// "Today's topic" on the home page: the same impromptu question for everyone today (lib/daily/daily-topic.ts),
// shown before signing up. The day comes from the visitor's own calendar, so the server renders a placeholder of
// the same size and the browser fills it in (no layout shift).
import Link from "next/link";
import { CalendarDays } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { useToday } from "@/components/daily/use-today";
import { dailyTopic } from "@/lib/daily/daily-topic";
import { cn } from "@/lib/utils";

export default function TodaysTopic() {
  const today = useToday();
  return (
    <section id="today" aria-labelledby="todays-topic" className="scroll-mt-24">
      <div className="bubble from-coach bg-accent px-6 py-5">
        <div className="min-w-0">
          <p id="todays-topic" className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
            <CalendarDays className="size-4" aria-hidden="true" /> Today&apos;s topic{today ? ` · #${today}` : ""}
          </p>
          <p className={cn("mt-2 text-xl leading-tight font-semibold text-balance", !today && "invisible")}>
            {today ? dailyTopic(today) : "Today's topic is loading"}
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            Everyone gets the same question today. Speak for a minute, then share your score grid. A new one comes at midnight.
          </p>
        </div>
        <Link href="/impromptu?daily=1" className={buttonVariants({ size: "lg", className: "mt-4 h-12 w-fit px-6 text-base" })}>
          Try today&apos;s topic
        </Link>
      </div>
    </section>
  );
}
