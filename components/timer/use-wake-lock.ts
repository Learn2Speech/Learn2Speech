"use client";
// Keeps the screen from turning off while `active`. A browser may not have it, or say no (battery saver): the
// page carries on either way. The browser drops the lock when the tab is hidden, so it's asked for again on return.
import { useEffect } from "react";

export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let done = false;
    async function request() {
      if (done || document.visibilityState !== "visible") return;
      try {
        const next = await navigator.wakeLock.request("screen");
        if (done) await next.release();
        else lock = next;
      } catch {} // refused: nothing to do
    }
    const onVisible = () => { void request(); };
    void request();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      done = true;
      document.removeEventListener("visibilitychange", onVisible);
      void lock?.release().catch(() => {});
    };
  }, [active]);
}
