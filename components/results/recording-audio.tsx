"use client"; // the player and what it's doing are shared by everything on the results page that plays or follows it
// One audio player for the whole results page, so the file is only loaded once. The transcript's controls, the
// best and roughest moments (components/results/moments.tsx) and the timeline all use it through useAudio().
// The behaviour itself (links, seeking, stopping) is in use-recording-audio.ts.
import { createContext, useCallback, useContext, useRef } from "react";
import { useRecordingAudio } from "@/components/results/use-recording-audio";
import type { TranscriptWord } from "@/lib/transcription/types";

type Player = Omit<ReturnType<typeof useRecordingAudio>, "audioRef"> & {
  // whoever shows the words says here how to light up the one being said (-1 for none)
  setWordListener: (listener: (index: number) => void) => void;
};

const PlayerContext = createContext<Player | null>(null);

export function useAudio(): Player {
  const player = useContext(PlayerContext);
  if (!player) throw new Error("useAudio needs <RecordingAudio> around it");
  return player;
}

export default function RecordingAudio({ recordingId, words, durationMs, children }: {
  recordingId?: string; // set on a real result: without it there's no audio (the tutorial)
  words: TranscriptWord[];
  durationMs: number;
  children: React.ReactNode;
}) {
  const listener = useRef<(index: number) => void>(() => {});
  const onWord = useCallback((index: number) => listener.current(index), []);
  const setWordListener = useCallback((next: (index: number) => void) => { listener.current = next; }, []);
  const { audioRef, ...player } = useRecordingAudio(recordingId, words, durationMs / 1000, onWord);
  return (
    <PlayerContext.Provider value={{ ...player, setWordListener }}>
      {/* no controls of its own: the buttons on the page drive it */}
      {recordingId && <audio ref={audioRef} preload="metadata" className="hidden" />}
      {children}
    </PlayerContext.Provider>
  );
}

// The timeline's legend entry for that outline, left out when there are no buttons to make one appear.
export function PlayingKey() {
  const { status, seekNote } = useAudio();
  if (seekNote || (status !== "ready" && status !== "loading")) return null;
  return <span className="flex items-center gap-2 print:hidden"><span aria-hidden="true" className="h-3 w-5 rounded-md border-2 border-foreground" /> part playing</span>;
}

// The outline on the timeline around the stretch now playing. Nothing when nothing is.
export function PlayingBand({ durationMs }: { durationMs: number }) {
  const { span } = useAudio();
  if (!span) return null;
  const left = Math.min(100, (span.startMs / durationMs) * 100);
  return (
    <span aria-hidden="true" data-playing className="pointer-events-none absolute -inset-y-2 rounded-xl border-2 border-foreground"
      style={{ left: `${left}%`, width: `${Math.min(100 - left, ((span.endMs - span.startMs) / durationMs) * 100)}%` }} />
  );
}
