"use client"; // listens with the browser's speech recognition
// The No-um game (/no-um). The rules are in lib/game/no-um.ts; this listens, runs the clock and shows the result.
//
// Privacy, the same rule as the live filler counter: nothing is recorded, saved or sent to Learn2Speech. When the
// browser can recognize speech on the device, it just starts. When it would send audio to the browser's own speech
// service, the speaker reads that first and presses "Allow and start" (remembered for this visit only). The
// microphone is switched off (abort, not stop) the moment a run ends or the page is left. Only the best score is
// kept, in this browser.
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Mic, Share2, Shuffle, Square } from "lucide-react";
import NoUmCard from "@/components/game/no-um-card";
import HelpTip from "@/components/help/help-tip";
import { MIC_BLOCKED, MicPermissionNote, useMicPermission } from "@/components/record/mic-permission";
import { useSpaceShortcut } from "@/components/record/use-space-shortcut";
import { holdSounds, playSound } from "@/components/ui-sounds";
import { Button, buttonVariants } from "@/components/ui/button";
import { BEST_KEY, elapsedSeconds, endingText, hear, newRun, readBest, secondsText, stop, tick, type Ending, type Run } from "@/lib/game/no-um";
import { formatClock, randomTopic } from "@/lib/impromptu/topics";
import { checkLiveSupport, createRecognition, installOnDevice, type LiveSupport, type Recognition } from "@/lib/live-fillers/speech-recognition";
import { FILLER_WORDS } from "@/lib/metrics/fillers";
import { cn } from "@/lib/utils";

const CHANGED = "l2s-no-um-change";
function subscribeBest(onChange: () => void) {
  window.addEventListener(CHANGED, onChange);
  window.addEventListener("storage", onChange); // another tab, or logging out there
  return () => { window.removeEventListener(CHANGED, onChange); window.removeEventListener("storage", onChange); };
}
const storedBest = () => { try { return readBest(localStorage.getItem(BEST_KEY)); } catch { return 0; } };
function saveBest(seconds: number) {
  try { localStorage.setItem(BEST_KEY, String(seconds)); } catch { return; } // private mode: just don't remember it
  window.dispatchEvent(new Event(CHANGED));
}

// picked once per visit, in the browser (the server can't: the page would not match)
let firstTopic = "";
const pickFirstTopic = () => (firstTopic ||= randomTopic());
const noSubscribe = () => () => {};

// errors that end the game; others (no speech, aborted) are normal
const FATAL: Record<string, string> = {
  "not-allowed": MIC_BLOCKED,
  "service-not-allowed": "Your browser's speech service isn't available, so the game can't run.",
  "network": "Your browser's speech service couldn't be reached. Check your internet connection and try again.",
  "language-not-supported": "Your browser can't recognize English live, so the game can't run here.",
  "audio-capture": "We can't hear your microphone. Check it's plugged in and not used by another app.",
};

export default function NoUmGame() {
  const [support, setSupport] = useState<LiveSupport | null>(null); // null while checking
  const [phase, setPhase] = useState<"idle" | "starting" | "listening" | "over">("idle");
  const [run, setRun] = useState<Run | null>(null);
  const [now, setNow] = useState(0);
  const [problem, setProblem] = useState("");
  const [allowedCloud, setAllowedCloud] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [picked, setPicked] = useState("");
  const [newBest, setNewBest] = useState(false);
  const [cardOpen, setCardOpen] = useState(false);
  const first = useSyncExternalStore(noSubscribe, pickFirstTopic, () => "");
  const topic = picked || first;
  const best = useSyncExternalStore(subscribeBest, storedBest, () => 0);
  const micPermission = useMicPermission();

  const recognition = useRef<Recognition | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const runRef = useRef<Run | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const stopButton = useRef<HTMLButtonElement>(null);
  const active = phase === "starting" || phase === "listening";

  useEffect(() => {
    let alive = true;
    checkLiveSupport().then((s) => { if (alive) setSupport(s); });
    return () => { alive = false; };
  }, []);

  // microphone off, right now
  function release() {
    clearInterval(timer.current);
    const r = recognition.current;
    recognition.current = null;
    if (r) {
      r.onstart = r.onresult = r.onerror = r.onend = null;
      try { r.abort(); } catch { /* already stopped */ }
    }
    holdSounds(false);
  }

  // end with no score
  function cancel(message: string) {
    release();
    runRef.current = null;
    setRun(null);
    setProblem(message);
    setPhase("idle");
  }

  function apply(next: Run) {
    runRef.current = next;
    setRun(next);
    if (!next.end) return;
    release();
    playSound("done");
    const record = next.end.seconds > storedBest();
    setNewBest(record);
    if (record) saveBest(next.end.seconds);
    setPhase("over");
  }

  function start() {
    if (active || !support || support === "none") return;
    if (support === "cloud" && !navigator.onLine) return setProblem("You're offline. Your browser needs the internet to recognize speech.");
    const r = createRecognition(support === "on-device");
    if (!r) return setSupport("none");
    release();
    if (support === "cloud") setAllowedCloud(true);
    setProblem("");
    setRun(null);
    runRef.current = null;
    setPhase("starting");
    holdSounds(true);
    recognition.current = r;
    let session = 0;
    r.onstart = () => {
      if (runRef.current) return; // a restart in the middle of a run
      const at = Date.now();
      runRef.current = newRun(at);
      setRun(runRef.current);
      setNow(at);
      setPhase("listening");
      timer.current = setInterval(() => {
        const t = Date.now();
        setNow(t);
        if (!runRef.current) return;
        const next = tick(runRef.current, t);
        if (next.end) apply(next);
      }, 200);
    };
    r.onresult = (event) => {
      if (!runRef.current) return;
      const phrases = Array.from({ length: event.results.length }, (_, i) => ({ text: event.results[i][0].transcript, final: event.results[i].isFinal }));
      apply(hear(runRef.current, session, phrases, Date.now()));
    };
    r.onerror = (event) => { if (FATAL[event.error]) cancel(FATAL[event.error]); };
    // browsers stop listening now and then: start again until the run ends
    r.onend = () => {
      session++;
      try { r.start(); } catch { cancel("Listening stopped unexpectedly. Please try again."); }
    };
    try { r.start(); } catch { cancel("Couldn't start listening. Please try again."); }
  }

  function end() {
    if (runRef.current) apply(stop(runRef.current));
    else cancel("");
  }

  // leaving the tab or the page ends the run with no score, and the microphone goes off
  const cancelRef = useRef(cancel);
  useEffect(() => { cancelRef.current = cancel; });
  useEffect(() => {
    const onHide = () => {
      if (document.hidden && recognition.current) cancelRef.current("The run stopped because you left the page, so it isn't scored.");
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      // the page stays in memory (Next.js), so also go back to the start
      if (recognition.current) cancelRef.current("");
    };
  }, []);

  // the button that was pressed is gone: move focus to what replaced it
  useEffect(() => {
    if (phase === "listening") stopButton.current?.focus();
    if (phase === "over") heading.current?.focus();
  }, [phase]);

  const ready = support === "on-device" || support === "cloud";
  const space = useSpaceShortcut(() => {
    if (active) { end(); return true; }
    // never a first "yes" to the speech service from a key press: that takes the button and the words beside it
    if (support === "on-device" || (support === "cloud" && allowedCloud)) { start(); return true; }
    return false;
  });

  function prepare() {
    setPreparing(true);
    installOnDevice().then((ok) => {
      setPreparing(false);
      setSupport(ok ? "on-device" : "cloud");
    });
  }

  if (support === "none") {
    return (
      <div className="bubble from-coach max-w-xl bg-accent p-6 sm:p-9">
        <h2 className="text-2xl font-semibold">This browser can&apos;t play the game</h2>
        <p className="mt-2 text-muted-foreground">It can&apos;t turn your speech into words while you talk. Try Chrome, Edge or Safari. You can still warm up here.</p>
        <Link href="/warm-up" className={cn(buttonVariants(), "mt-5 h-12 px-6 text-base")}>Warm up</Link>
      </div>
    );
  }

  const ending: Ending | null = phase === "over" ? run?.end ?? null : null;
  const seconds = run ? elapsedSeconds(run, now) : 0;
  const waiting = phase === "listening" && run?.startedAt === null;
  const fillers = `${FILLER_WORDS.slice(0, -1).join(", ")} or ${FILLER_WORDS.at(-1)}`;

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col items-center gap-7 text-center">
      <div className="bubble from-coach w-full bg-accent p-5 text-left sm:p-6">
        <p className="text-sm font-medium text-muted-foreground">Your topic</p>
        <p dir="auto" className="text-xl font-semibold max-sm:min-h-14">{topic}</p>
        {!active && (
          <Button variant="ghost" size="lg" className="-ml-3" onClick={() => setPicked(randomTopic(topic))}>
            <Shuffle aria-hidden="true" /> New topic
          </Button>
        )}
      </div>

      <div className="on-teal flex size-52 flex-col items-center justify-center rounded-full bg-teal text-teal-foreground sm:size-60">
        <p role="timer" aria-label="Seconds survived" className="text-6xl font-bold tracking-[-0.04em] tabular-nums sm:text-7xl">{formatClock(seconds)}</p>
        <p className="text-sm">
          {phase === "starting" ? "Getting the microphone..." : waiting ? "Start talking" : phase === "listening" ? "Keep going" : phase === "over" ? "Run over" : "Ready"}
        </p>
      </div>

      <p role="status" className="sr-only">
        {waiting ? "Listening. Start talking. The clock starts at your first word." : phase === "listening" ? "The clock is running." : ""}
      </p>

      {ending && (
        <div className="w-full space-y-1">
          <h2 ref={heading} tabIndex={-1} className="text-2xl font-semibold outline-none">
            {ending.reason === "nothing" ? "No score this time" : `You lasted ${secondsText(ending.seconds)}`}
          </h2>
          <p>{endingText(ending)}</p>
          {newBest && <p className="font-semibold text-brand">That&apos;s your new best.</p>}
          {ending.reason !== "nothing" && <p className="text-sm text-muted-foreground">Timed from your first word, as far as your browser heard.</p>}
        </div>
      )}

      {problem && <p role="alert" className="shake w-full rounded-2xl bg-destructive/10 px-4 py-3 text-destructive">{problem}</p>}

      <div className="flex flex-wrap items-center justify-center gap-3">
        {active ? (
          <Button ref={stopButton} data-sound="none" className="h-14 px-8 text-base" onClick={end}><Square aria-hidden="true" /> Stop</Button>
        ) : support === "downloadable" ? (
          <Button className="h-14 px-8 text-base" disabled={preparing} onClick={prepare}>{preparing ? "Setting up..." : "Set up on this device"}</Button>
        ) : (
          <Button data-sound="start" className="h-14 px-8 text-base" disabled={!ready} onClick={start}>
            <Mic aria-hidden="true" /> {support === "cloud" && !allowedCloud ? "Allow and start" : phase === "over" ? "Again" : "Start"}
          </Button>
        )}
        {ending && ending.reason !== "nothing" && (
          <Button variant="outline" className="h-14 px-6 text-base" onClick={() => setCardOpen(true)}><Share2 aria-hidden="true" /> Share card</Button>
        )}
      </div>

      {support === "cloud" && !allowedCloud && (
        <p className="max-w-[55ch] text-sm">
          To hear your words, this browser sends your audio to its own speech service (for example Google in Chrome, Microsoft in Edge). Learn2Speech never receives or saves it.
        </p>
      )}
      {support === "downloadable" && (
        <p className="max-w-[55ch] text-sm">Your browser needs a one-time English download. After that your speech is recognized on your device and your audio isn&apos;t sent anywhere.</p>
      )}
      {!active && ready && <MicPermissionNote state={micPermission} />}

      <p className="font-medium tabular-nums">{best ? `Your best: ${secondsText(best)}` : "No best score yet"}</p>

      <div className="max-w-[55ch] text-sm text-muted-foreground">
        <p>
          The run ends at {fillers}, as far as your browser heard. <HelpTip topic="noum" />
        </p>
        {space.enabled && ready && <p className="max-md:hidden">Press Space to start or stop.</p>}
      </div>

      {cardOpen && ending && <NoUmCard ending={ending} topic={topic} onClose={() => setCardOpen(false)} />}
    </div>
  );
}
