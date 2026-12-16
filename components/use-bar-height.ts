"use client";
// Bars that stay on screen (tutorial bar, cookie notice, History's pinned chart) share their height as a CSS
// variable on <html>, so globals.css can keep the footer and any keyboard-focused item clear of them
// (WCAG 2.4.11, focus not hidden) and the cookie notice can sit on top of the tutorial bar.
import { useEffect, type RefObject } from "react";

// shown: re-measure when the bar appears or goes away (the cookie notice mounts after load)
export function useBarHeight(ref: RefObject<HTMLElement | null>, name: "--tour-h" | "--notice-h" | "--pin-h", shown = true) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const root = document.documentElement;
    const ro = new ResizeObserver(() => root.style.setProperty(name, `${el.offsetHeight}px`));
    ro.observe(el);
    return () => { ro.disconnect(); root.style.removeProperty(name); };
  }, [ref, name, shown]);
}
