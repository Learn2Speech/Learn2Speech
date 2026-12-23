"use client";
// Space to start and stop recording (rules in lib/space-shortcut.ts), and the on/off setting, which
// follows your account. The page says it exists right under the Start button, with a button to turn it off or on.
import { useCallback, useEffect, useRef } from "react";
import { setSetting, useSetting } from "@/components/settings/use-setting";
import { isSpaceShortcut } from "@/lib/space-shortcut";

export function useSpaceShortcut(onSpace: () => boolean) {
  // on by default; the server draws "on" too, so the hint doesn't jump
  const enabled = useSetting("space_shortcut") !== "off";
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

  const setEnabled = useCallback((on: boolean) => setSetting("space_shortcut", on ? "on" : "off"), []);
  return { enabled, setEnabled };
}
