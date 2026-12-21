"use client";
// Space to start and stop recording (rules in lib/space-shortcut.ts), and the on/off setting saved in this
// browser. The page says it exists right under the Start button, with a button to turn it off or on.
import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { isSpaceShortcut, SPACE_KEY } from "@/lib/space-shortcut";

const CHANGED = "l2s-space-shortcut-changed";
const subscribe = (fn: () => void) => {
  window.addEventListener("storage", fn);
  window.addEventListener(CHANGED, fn);
  return () => { window.removeEventListener("storage", fn); window.removeEventListener(CHANGED, fn); };
};
const read = () => { try { return localStorage.getItem(SPACE_KEY) !== "off"; } catch { return true; } };

export function useSpaceShortcut(onSpace: () => boolean) {
  // on by default; the server draws "on" too, so the hint doesn't jump
  const enabled = useSyncExternalStore(subscribe, read, () => true);
  const handler = useRef(onSpace);
  useEffect(() => { handler.current = onSpace; });

  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      const el = (document.activeElement ?? document.body) as HTMLElement;
      const ok = isSpaceShortcut({
        key: e.key, repeat: e.repeat, modifier: e.ctrlKey || e.altKey || e.shiftKey || e.metaKey,
        tag: el.tagName, role: el.getAttribute("role"), editable: el.isContentEditable,
        dialogOpen: Boolean(document.querySelector('[role="dialog"], [role="alertdialog"]')),
      });
      // only stop the page from scrolling when the press actually did something
      if (ok && handler.current()) e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [enabled]);

  const setEnabled = useCallback((on: boolean) => {
    try { if (on) localStorage.removeItem(SPACE_KEY); else localStorage.setItem(SPACE_KEY, "off"); } catch { /* storage blocked */ }
    window.dispatchEvent(new Event(CHANGED));
  }, []);
  return { enabled, setEnabled };
}
