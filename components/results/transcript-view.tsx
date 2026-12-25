"use client"; // the player, search and download all run in the browser
// The full transcript, with the filler words and long pauses our metrics found marked right where they
// happened, plus tools: play the recording, click any word to hear it from there (the word being said lights
// up), search, copy and download as a .txt file. It doesn't detect anything itself: it matches the timestamps
// from SpeechMetrics. On the tutorial (no recordingId) there's no player; search and download still work.
//
// Keyboard: the words are one Tab stop (a "roving" focus): Tab into the transcript, arrow keys move word to
// word, Enter or Space plays from there, Home/End jump to the ends. Screen readers hear the focused word, but
// the playing highlight is silent: it would otherwise announce every word.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { pauseQuality, type PauseKind } from "@/lib/metrics/pause-quality";
import { ChevronDown, ChevronUp, Download, Pause, Play, Search } from "lucide-react";
import type { SpeechMetrics } from "@/lib/metrics/types";
import CopyTranscriptButton from "@/components/results/copy-transcript-button";
import UnclearWords from "@/components/results/unclear-words";
import { useRecordingAudio } from "@/components/results/use-recording-audio";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Transcript } from "@/lib/transcription/types";
import { clock, findMatches, transcriptFileName, transcriptFileText } from "@/lib/transcript-tools";
import { cn } from "@/lib/utils";

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// scrolls the transcript box (not the whole page) so a word sits a third of the way down
function scrollIntoBox(box: HTMLElement, el: HTMLElement, onlyIfHidden: boolean) {
  const top = el.offsetTop, bottom = top + el.offsetHeight;
  if (onlyIfHidden && top >= box.scrollTop && bottom <= box.scrollTop + box.clientHeight) return;
  box.scrollTo({ top: Math.max(0, top - box.clientHeight / 3), behavior: reducedMotion() ? "auto" : "smooth" });
}

export default function TranscriptView({ transcript, metrics, recordingId, name, createdAt }: {
  transcript: Transcript;
  metrics: SpeechMetrics;
  recordingId?: string; // set on a real result: turns on the player
  name?: string;        // for the downloaded file
  createdAt?: string;
}) {
  const words = transcript.words;
  const boxRef = useRef<HTMLDivElement>(null);

  // the word being said: set straight on the element (no re-render of 700 words for every word spoken)
  const onWord = useCallback((i: number) => {
    const box = boxRef.current;
    if (!box) return;
    box.querySelector("[data-current]")?.removeAttribute("data-current");
    const el = i >= 0 ? box.querySelector<HTMLElement>(`[data-w="${i}"]`) : null;
    if (!el) return;
    el.setAttribute("data-current", "");
    scrollIntoBox(box, el, true);
  }, []);
  const { audioRef, status, formatLabel, playing, time, duration: audioLength, seekNote, playFrom, toggle, seekTo, retry } =
    useRecordingAudio(recordingId, words, transcript.durationMs / 1000, onWord);
  const canPlay = status === "ready" && words.length > 0;

  // search
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const matches = useMemo(() => findMatches(words, query), [words, query]);
  const matchOf = useMemo(() => {
    const map = new Map<number, number>();
    matches.forEach((m, n) => { for (let j = 0; j < m.length; j++) map.set(m.first + j, n); });
    return map;
  }, [matches]);
  const current = matches.length ? Math.min(active, matches.length - 1) : -1;
  useEffect(() => {
    const box = boxRef.current;
    const el = current >= 0 ? box?.querySelector<HTMLElement>(`[data-w="${matches[current].first}"]`) : null;
    if (box && el) scrollIntoBox(box, el, false);
  }, [current, matches]);
  const step = (by: number) => matches.length && setActive((current + by + matches.length) % matches.length);

  // roving focus: which word gets the one Tab stop
  const [focusIdx, setFocusIdx] = useState(0);
  function onKeyDown(e: React.KeyboardEvent) {
    if (!canPlay) return;
    const moves: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1, PageDown: 20, PageUp: -20 };
    let next: number | null = null;
    if (e.key in moves) next = focusIdx + moves[e.key];
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = words.length - 1;
    if (next === null) return;
    e.preventDefault();
    next = Math.max(0, Math.min(words.length - 1, next));
    setFocusIdx(next);
    boxRef.current?.querySelector<HTMLElement>(`[data-w="${next}"]`)?.focus();
  }

  function download() {
    const blob = new Blob([transcriptFileText(transcript.text, name, createdAt, transcript.durationMs)], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = transcriptFileName(name);
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // A filler's startMs is the start time of the word it came from; a pause starts where the word before it ends
  const fillerStarts = new Set(metrics.fillers.map((filler) => filler.startMs));
  const pausesAfter = new Map(metrics.pauses.map((pause) => [pause.startMs, pause.durationMs]));
  // where each pause fell (lib/metrics/pause-quality.ts); null when the transcript has no punctuation to go on
  const quality = pauseQuality(metrics.pauses, transcript.words);
  const kindAt = new Map(quality ? metrics.pauses.map((pause, i) => [pause.startMs, quality.kinds[i]]) : []);
  const duration = Number.isFinite(audioLength) && audioLength > 0 ? audioLength : 0;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <h2 className="text-2xl font-semibold">Transcript</h2>
          <CopyTranscriptButton text={transcript.text} />
          <Button variant="outline" onClick={download} className="print:hidden"><Download /> Download .txt</Button>
        </div>
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <mark className="rounded bg-highlight/30 px-1 text-foreground">um</mark> filler word
          </span>
          {quality ? (
            <>
              <span className="flex items-center gap-1.5"><PauseMarker durationMs={1500} kind="sentence" legend /> pause at a sentence end or comma</span>
              <span className="flex items-center gap-1.5"><PauseMarker durationMs={1500} kind="mid" legend /> mid-sentence pause</span>
            </>
          ) : (
            <span className="flex items-center gap-1.5">
              <PauseMarker durationMs={1500} /> long pause
            </span>
          )}
        </p>
      </div>

      {recordingId && (
        <div className="mt-6 print:hidden">
          {/* no controls of its own: the buttons below drive it */}
          <audio ref={audioRef} preload="metadata" className="hidden" />
          {status === "ready" ? (
            <>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <Button onClick={toggle} data-sound={playing ? "stop" : "start"} className="h-11 w-28 shrink-0 px-4">
                  {playing ? <><Pause /> Pause</> : <><Play /> Play</>}
                </Button>
                <span className="w-24 shrink-0 text-sm tabular-nums">
                  {clock(time)}{duration > 0 && <span className="text-muted-foreground"> / {clock(duration)}</span>}
                </span>
                {duration > 0 && (
                  <input type="range" min={0} max={duration} step={0.1} value={Math.min(time, duration)}
                    onChange={(e) => seekTo(Number(e.target.value))}
                    aria-label="Position in the recording" aria-valuetext={`${clock(time)} of ${clock(duration)}`}
                    className="h-11 w-full min-w-0 cursor-pointer accent-(--primary) sm:w-auto sm:flex-1" />
                )}
              </div>
              <p className="mt-2 text-sm text-muted-foreground">
                Click any word to hear it from there. With a keyboard: Tab into the transcript, move with the arrow keys, press Enter to play.
              </p>
              {seekNote && (
                <p role="status" className="mt-1 text-sm">This recording can&apos;t jump to a word in your browser, so it may play from the start.</p>
              )}
            </>
          ) : (
            <p role="status" className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
              {status === "loading" && "Loading the recording..."}
              {status === "missing" && "The audio for this recording isn't stored any more, so it can't be played here."}
              {status === "unsupported" && `Your browser can't play this recording's format (${formatLabel}). Try another browser, such as Chrome or Firefox.`}
              {status === "error" && (
                <>
                  <span>Couldn&apos;t load the recording.</span>
                  <Button variant="outline" onClick={retry} className="h-9">Try again</Button>
                </>
              )}
            </p>
          )}
        </div>
      )}

      {/* the few words the transcriber was least sure of: hear just that word, or find it without a player */}
      <UnclearWords words={words} canPlay={canPlay}
        onHear={(w) => { setFocusIdx(w.index); playFrom(Math.max(0, w.startMs / 1000 - 0.15), w.endMs / 1000 + 0.2, (w.startMs + 1) / 1000); }}
        onShow={(w) => {
          setFocusIdx(w.index);
          onWord(w.index); // highlights it and scrolls the box; the box itself may be off screen on a phone
          boxRef.current?.scrollIntoView({ block: "center", behavior: reducedMotion() ? "auto" : "smooth" });
        }} />

      {words.length > 0 && (
        <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2 print:hidden">
          <label htmlFor="transcript-search" className="sr-only">Search the transcript</label>
          <div className="relative w-full max-w-xs">
            <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input id="transcript-search" type="search" placeholder="Search the transcript" value={query} autoComplete="off"
              onChange={(e) => { setQuery(e.target.value); setActive(0); }}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); step(e.shiftKey ? -1 : 1); } }}
              className="h-11 pl-9 text-base" />
          </div>
          {query.trim() && (
            <>
              <span aria-live="polite" className="text-sm tabular-nums text-muted-foreground">
                {matches.length === 0 ? "No matches" : `${current + 1} of ${matches.length} ${matches.length === 1 ? "match" : "matches"}`}
              </span>
              {matches.length > 1 && (
                <span className="flex">
                  <Button variant="ghost" size="icon" onClick={() => step(-1)} aria-label="Previous match" className="size-11"><ChevronUp /></Button>
                  <Button variant="ghost" size="icon" onClick={() => step(1)} aria-label="Next match" className="size-11"><ChevronDown /></Button>
                </span>
              )}
            </>
          )}
        </div>
      )}

      {/* scrolls on its own so a long speech doesn't push everything else down. "relative" makes the word
          positions measured from this box, for scrolling to a word. */}
      <div ref={boxRef} dir="auto" onKeyDown={onKeyDown}
        role={canPlay ? "group" : undefined} aria-label={canPlay ? "Transcript words: press Enter on a word to play from there" : undefined}
        tabIndex={canPlay ? undefined : 0}
        className="relative mt-4 max-h-[32rem] overflow-y-auto rounded-[1.75rem] bg-card p-6 text-lg leading-[1.75] outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:p-8 sm:text-xl sm:leading-[1.75] print:max-h-none print:overflow-visible">
        {words.length === 0
          ? transcript.text
          : words.map((word, i) => {
              const pause = pausesAfter.get(word.end);
              const match = matchOf.get(i);
              const text = fillerStarts.has(word.start)
                ? <mark className="rounded-full bg-highlight/30 px-1.5 font-medium text-foreground">{word.text}</mark>
                : word.text;
              const matchClass = match === undefined ? "" : match === current ? "bg-brand/40 ring-2 ring-brand" : "bg-brand/15 ring-1 ring-brand/60";
              return (
                <span key={i}>
                  {canPlay ? (
                    <button type="button" data-w={i} tabIndex={i === focusIdx ? 0 : -1}
                      onClick={() => { setFocusIdx(i); playFrom(word.start / 1000); }} onFocus={() => setFocusIdx(i)}
                      className={cn("inline cursor-pointer rounded-sm text-left outline-none transition-colors duration-150 hover:bg-foreground/8 focus-visible:ring-3 focus-visible:ring-ring/50 data-current:bg-teal-mark/30 data-current:underline data-current:decoration-teal-mark data-current:decoration-2 data-current:underline-offset-4", matchClass)}>
                      {text}
                    </button>
                  ) : (
                    <span data-w={i} className={cn("rounded-sm data-current:bg-teal-mark/30 data-current:underline data-current:decoration-teal-mark data-current:decoration-2 data-current:underline-offset-4", matchClass)}>{text}</span>
                  )}
                  {pause !== undefined && <PauseMarker durationMs={pause} kind={kindAt.get(word.end)} />}{" "}
                </span>
              );
            })}
      </div>
    </div>
  );
}

const KIND_WORDS: Record<PauseKind, string> = { sentence: "at a sentence end", clause: "after a comma", mid: "mid-sentence" };

// A small pill like "2.1s" showing how long a silence lasted. Mid-sentence: solid outline and ink text; at a
// sentence end or comma: dashed and muted. Screen readers hear where it fell (not in the legend, which says it).
function PauseMarker({ durationMs, kind, legend = false }: { durationMs: number; kind?: PauseKind; legend?: boolean }) {
  return (
    <span className={cn("mx-1 inline-flex items-center gap-1 rounded-full border px-2 align-middle text-xs leading-5",
      kind === "mid" ? "border-foreground/60 text-foreground" : "border-dashed border-muted-foreground/60 text-muted-foreground")}>
      <Pause aria-hidden="true" className="size-3" /> {(durationMs / 1000).toFixed(1)}s
      {kind && !legend && <span className="sr-only"> pause, {KIND_WORDS[kind]}</span>}
    </span>
  );
}
