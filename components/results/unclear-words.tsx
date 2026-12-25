"use client"; // the hear-it buttons drive the transcript's player, and hiding is kept for the visit
// "Words the transcriber found unclear": up to 5 words speech recognition was least sure of
// (lib/metrics/unclear-words.ts), each with "Hear it" (plays just that word) or, without a player, "Show" (finds
// it in the transcript). Lives inside TranscriptView, which owns the player. Results page only (owner only).
// The wording never says a word was said wrong: confidence also drops with noise, a quiet mic, fast speech and
// unusual words. Hiding a word lasts for this visit only (nothing is saved).
import { useMemo, useRef, useState } from "react";
import { Play, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { unclearWords, type UnclearWord } from "@/lib/metrics/unclear-words";
import type { TranscriptWord } from "@/lib/transcription/types";

export default function UnclearWords({ words, canPlay, onHear, onShow }: {
  words: TranscriptWord[];
  canPlay: boolean;
  onHear: (word: UnclearWord) => void;
  onShow: (word: UnclearWord) => void;
}) {
  const result = useMemo(() => unclearWords(words), [words]);
  const [hidden, setHidden] = useState<Set<number>>(new Set());
  const listRef = useRef<HTMLUListElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  if (!result) return null;

  if (result.kind === "take") {
    return (
      <div className="mt-6 rounded-[1.75rem] bg-accent p-6 print:hidden">
        <h3 className="text-xl font-semibold">Hard to hear in places</h3>
        <p className="mt-1 max-w-[65ch] text-muted-foreground">
          The transcriber was unsure of quite a few words in this take, so we&apos;re not picking out single ones. That
          usually comes from the recording itself: a quiet or far-away mic, or background noise. If the transcript
          looks wrong in places, try recording closer to the mic somewhere quieter.
        </p>
      </div>
    );
  }

  const shown = result.words.filter((w) => !hidden.has(w.index));
  function hide(w: UnclearWord) {
    // focus moves to the next word's button, or the heading when it was the last one, so it isn't lost
    const at = shown.indexOf(w);
    setHidden((h) => new Set(h).add(w.index));
    requestAnimationFrame(() => {
      const buttons = listRef.current?.querySelectorAll<HTMLButtonElement>("[data-hear]");
      const next = buttons?.[Math.min(at, buttons.length - 1)];
      (next ?? headingRef.current)?.focus();
    });
  }

  return (
    <div className="mt-6 rounded-[1.75rem] bg-accent p-6 print:hidden">
      <h3 ref={headingRef} tabIndex={-1} className="text-xl font-semibold outline-none">Words the transcriber found unclear</h3>
      <p className="mt-1 max-w-[65ch] text-muted-foreground">
        Speech recognition was least sure of these. That can come from a quiet mic, background noise, speaking fast or
        an unusual word, not just from how it was said. Worth saying a little slower and fuller next time.
      </p>
      {shown.length ? (
        <ul ref={listRef} className="mt-4 space-y-1">
          {shown.map((w) => (
            <li key={w.index} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1.5">
              <span className="min-w-24 text-lg font-medium break-words"><bdi>{w.word}</bdi></span>
              {w.times > 1 && <span className="text-sm text-muted-foreground">unclear {w.times} times</span>}
              <span className="ml-auto flex items-center gap-1">
                {canPlay ? (
                  <Button data-hear data-sound="none" variant="outline" onClick={() => onHear(w)} className="h-10 bg-background max-sm:h-11" aria-label={`Hear it: \u201c${w.word}\u201d`}>
                    <Play /> Hear it
                  </Button>
                ) : (
                  <Button data-hear variant="outline" onClick={() => onShow(w)} className="h-10 bg-background max-sm:h-11" aria-label={`Show \u201c${w.word}\u201d in the transcript`}>
                    <Search /> Show
                  </Button>
                )}
                <Button variant="ghost" size="icon" onClick={() => hide(w)} className="size-10 max-sm:size-11" aria-label={`Hide \u201c${w.word}\u201d from this list`}>
                  <X />
                </Button>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p role="status" className="mt-4">All hidden for this visit.</p>
      )}
    </div>
  );
}
