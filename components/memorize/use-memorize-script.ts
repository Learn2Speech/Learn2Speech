"use client";
// /record?memorize=1: the final take from Memorize mode. Brings the script saved by components/memorize into
// Record's script row, so the take is compared with it (skipped words and all). Null when not asked for.
import { useSyncExternalStore } from "react";
import { MEMORIZE_KEY, readSaved } from "@/lib/memorize/memorize";
import { MAX_SCRIPT_LENGTH } from "@/lib/script/types";

const noSubscribe = () => () => {};
function read(): string | null {
  try {
    if (!new URLSearchParams(window.location.search).has("memorize")) return null;
    return readSaved(localStorage.getItem(MEMORIZE_KEY), MAX_SCRIPT_LENGTH)?.script ?? null;
  } catch {
    return null;
  }
}

export function useMemorizeScript(): string | null {
  return useSyncExternalStore(noSubscribe, read, () => null);
}
