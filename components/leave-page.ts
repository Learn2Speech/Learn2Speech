"use client";
// Asks "Leave site?" before a reload or a closed tab throws away something that isn't saved yet, like a fresh recording.
import { useEffect } from "react";

export function useLeaveWarning(unsaved: boolean) {
  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);
}

// Goes to a page with a full reload, without that question. For logging out: nothing may keep the old account's page
// open, and a reload also clears the pages Next.js keeps in memory (an unsent recording, a script).
export function leaveNow(url: string) {
  window.addEventListener("beforeunload", (event) => event.stopImmediatePropagation(), { capture: true });
  window.location.replace(url);
}
