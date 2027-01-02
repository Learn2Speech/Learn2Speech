"use client";
// Which way the home page is shown: "walk" (sideways, one stop at a time) or "read" (one ordinary page). People who ask
// their computer for less motion start with "read"; whatever someone picks is remembered on this device.
// HOME_VIEW_SCRIPT does the same before the first paint, so the page never flashes the wrong layout. Without JavaScript
// nothing is set, which is the ordinary page.
import { useSyncExternalStore } from "react";

export type HomeView = "walk" | "read";
const KEY = "l2s-home-view"; // listed in /privacy
const CHANGED = "l2s-home-view";

function current(): HomeView {
  let saved: string | null = null;
  try { saved = localStorage.getItem(KEY); } catch { /* storage blocked: go by the motion setting */ }
  if (saved === "walk" || saved === "read") return saved;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "read" : "walk";
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGED, onChange);
  return () => window.removeEventListener(CHANGED, onChange);
}

export function useHomeView(): HomeView | null {
  return useSyncExternalStore(subscribe, current, () => null);
}

export function setHomeView(view: HomeView) {
  try { localStorage.setItem(KEY, view); } catch { /* it still changes for this visit */ }
  window.dispatchEvent(new Event(CHANGED));
}
