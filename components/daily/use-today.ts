"use client";
// Today's day number for Topic of the day (lib/daily/daily-topic.ts), from the browser's own calendar. null on the
// server, which doesn't know the person's time zone. Updates by itself at local midnight.
import { useSyncExternalStore } from "react";
import { dayNumber } from "@/lib/daily/daily-topic";

function atMidnight(onChange: () => void) {
  let timer: ReturnType<typeof setTimeout>;
  const wait = () => {
    const now = new Date();
    const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    timer = setTimeout(() => { onChange(); wait(); }, next.getTime() - now.getTime() + 500);
  };
  wait();
  return () => clearTimeout(timer);
}

export function useToday(): number | null {
  return useSyncExternalStore(atMidnight, () => dayNumber(Date.now()), () => null);
}
