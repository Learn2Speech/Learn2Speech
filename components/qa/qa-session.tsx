"use client";
// The Q&A session (app/questions/[id]): the coach asks a question out loud, a 3-second beat, you answer against a
// countdown, press Done, and the coach reacts (spoken), then scores the answer and offers a tip and a stronger answer.
// Flag, Try again (once per question), Next; a summary worked out in code at the end.
// Costs and limits: lib/qa/limits.ts. The server does all the checking; this page only shows what's left.
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Flag, Mic, RotateCcw, SkipForward, Volume2, VolumeX } from "lucide-react";
import Coach, { type CoachState } from "@/components/qa/coach";
import { useAnswerRecorder } from "@/components/qa/use-answer-recorder";
import { useCoachVoice } from "@/components/qa/use-coach-voice";
import { Rating } from "@/components/results/impromptu-review";
import { Button, buttonVariants } from "@/components/ui/button";
import Segments from "@/components/ui/segments";
import { playSound } from "@/components/ui-sounds";
import { useLeaveWarning } from "@/components/leave-page";
import { QA_USER_DAILY_ROUNDS, sizesThatFit, type QaLeft } from "@/lib/qa/limits";
import { partialString } from "@/lib/qa/partial-json";
import { latestAnswers, roundSummary } from "@/lib/qa/summary";
import { DIFFICULTIES, DIFFICULTY_NAMES, MAX_ATTEMPTS, ROUND_SIZES, SCORE_PARTS, type AnswerRow, type Difficulty, type Evaluation, type RoundRow, type RoundSize } from "@/lib/qa/types";
import { cn } from "@/lib/utils";

type Stage = "setup" | "starting" | "paused" | "asking" | "ready" | "recording" | "sending" | "feedback" | "problem" | "summary";
type Problem = { message: string; retry: "record" | "resend" | "reuse" | "start" | null };
type Live = { reaction: string; heard: { seconds: number; fillers: number } | null };

const READY_SECONDS = 3;
const WARN_SECONDS = 10;
const RING = 2 * Math.PI * 54;

export type SessionProps = {
  recordingId: string;
  topic: string;
  round: (RoundRow & { answers: AnswerRow[] }) | null; // an unfinished round to resume, or a finished one to review
  flagged: string[]; // the flagged questions of this speech
  left: QaLeft;
  startFlagged: boolean;
};

export default function QaSession({ recordingId, topic, round: initial, flagged: initialFlagged, left: initialLeft, startFlagged }: SessionProps) {
  const voice = useCoachVoice();
  const [stage, setStage] = useState<Stage>(initial ? (initial.status === "done" ? "summary" : "paused") : "setup");
  const [round, setRound] = useState(initial);
  const [answers, setAnswers] = useState<AnswerRow[]>(initial?.answers ?? []);
  const [index, setIndex] = useState(initial ? Math.min(initial.current_index, initial.questions.length - 1) : 0);
  const [attempt, setAttempt] = useState(1);
  const [left, setLeft] = useState(initialLeft);
  const [flagged, setFlagged] = useState(() => new Set(initialFlagged));
  const [difficulty, setDifficulty] = useState<Difficulty>(initial?.difficulty ?? "judge");
  const sizes = sizesThatFit(left.answersLeft);
  const [count, setCount] = useState<RoundSize>(3);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [live, setLive] = useState<Live>({ reaction: "", heard: null });
  const [clock, setClock] = useState({ start: 0, now: 0 });
  const [reacting, setReacting] = useState(false);
  const run = useRef(0); // bumped on every step, so a late timer or speech from an earlier step does nothing
  const lastBlob = useRef<Blob | null>(null);
  const coachBox = useRef<HTMLDivElement>(null);
  const focusTarget = useRef<HTMLHeadingElement>(null);

  const setLevel = useCallback((level: number) => { coachBox.current?.style.setProperty("--level", String(level)); }, []);
  const recorder = useAnswerRecorder(setLevel);
  useLeaveWarning(stage === "recording" || stage === "sending");

  const question = round?.questions[index];
  const limit = round ? DIFFICULTIES[round.difficulty].seconds : 60;
  const latest = latestAnswers(answers);
  const current = answers.filter((a) => a.question_index === index).sort((a, b) => b.attempt - a.attempt)[0];
  const elapsed = Math.max(0, (clock.now - clock.start) / 1000);

  // move focus to the new step's heading, so keyboard and screen reader users land on what changed
  const doneButton = useRef<HTMLButtonElement>(null);
  const replyBox = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (stage === "recording") doneButton.current?.focus();
    else if (stage === "feedback") replyBox.current?.focus();
    else if (["setup", "summary", "asking", "paused"].includes(stage)) focusTarget.current?.focus();
  }, [stage, index]);

  // The clock for the ready beat and the answer. Each tick also moves on when time is up: ready beat over ->
  // record; answer time over -> stop. The tick reads the latest render through a ref.
  const tick = useRef<() => void>(() => {});
  useEffect(() => {
    tick.current = () => {
      const now = performance.now();
      setClock((c) => ({ ...c, now }));
      const passed = (now - clock.start) / 1000;
      if (stage === "ready" && passed >= readySeconds()) beginRecording();
      if (stage === "recording" && passed >= limit) void finishAnswer();
    };
  });
  useEffect(() => {
    if (stage !== "ready" && stage !== "recording") return;
    const id = setInterval(() => tick.current(), 200);
    return () => clearInterval(id);
  }, [stage]);

  const stopping = useRef(false);
  // a plain function (not memoized), so it always sends with the current question and try
  async function finishAnswer() {
    if (stopping.current) return; // the timer and the Done button can both get here
    stopping.current = true;
    setStage("sending");
    const token = ++run.current;
    const recorded = await recorder.stop();
    stopping.current = false;
    playSound("stop");
    if (token !== run.current) return;
    if (!recorded || !recorded.heard || recorded.ms < 1500) {
      setProblem({ message: "We didn't hear anything, so nothing was sent and nothing was used up. Check your microphone and answer again.", retry: "record" });
      setStage("problem");
      return;
    }
    lastBlob.current = recorded.blob;
    void send(recorded.blob, attempt);
  }


  function readySeconds() {
    // with no voice the question has to be read, so the beat grows with its length
    if (voice.on && voice.available) return READY_SECONDS;
    return Math.max(READY_SECONDS, Math.ceil((question?.text.split(" ").length ?? 0) * 0.3));
  }

  async function ask(i: number, r = round) {
    const token = ++run.current;
    setIndex(i);
    setLive({ reaction: "", heard: null });
    setProblem(null);
    setStage("asking");
    playSound("pop");
    const text = r?.questions[i]?.text;
    if (text) await voice.speak(text);
    if (token === run.current) void getReady();
  }

  async function getReady() {
    const token = ++run.current;
    voice.stop();
    setProblem(null);
    setStage("ready");
    const t = performance.now();
    setClock({ start: t, now: t });
    const trouble = await recorder.prepare(); // the microphone opens during the beat
    if (token !== run.current) { recorder.cancel(); return; }
    if (trouble) { setProblem({ message: trouble, retry: "record" }); setStage("problem"); }
  }

  function beginRecording() {
    if (!recorder.start()) return; // still waiting for the microphone: the effect tries again on the next tick
    ++run.current;
    playSound("start");
    const t = performance.now();
    setClock({ start: t, now: t });
    setStage("recording");
  }

  function notYet() {
    ++run.current;
    recorder.cancel();
    setStage("paused");
  }

  // Sends the answer (or, with reuse, asks the server to re-run only the coach on the saved transcript)
  async function send(blob: Blob | null, tryNumber: number) {
    const token = ++run.current;
    if (!round) return;
    setStage("sending");
    setLive({ reaction: "", heard: null });
    const form = new FormData();
    form.set("index", String(index));
    form.set("attempt", String(tryNumber));
    if (blob) form.set("audio", blob, blob.type.includes("mp4") ? "answer.m4a" : "answer.webm");
    else form.set("reuse", "1");
    let response: Response;
    try {
      response = await fetch(`/api/qa/rounds/${round.id}/answers`, { method: "POST", body: form });
    } catch {
      setProblem({ message: "Your answer didn't send. Check your connection and try again.", retry: blob ? "resend" : "reuse" });
      setStage("problem");
      return;
    }
    if (!response.ok || !response.body) {
      const body = await response.json().catch(() => ({})) as { error?: string };
      setProblem({ message: body.error ?? "Something went wrong. Please try again.", retry: response.status === 429 ? null : blob ? "resend" : "reuse" });
      setStage("problem");
      return;
    }
    if (blob) setLeft((l) => ({ ...l, answersLeft: Math.max(0, l.answersLeft - 1) }));
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = "", reply = "", spoke = false, finished = false;
    let heard: { seconds: number; fillers: number } | null = null;
    let speaking: Promise<void> = Promise.resolve();
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += value;
      let end: number;
      while ((end = buffer.indexOf("\n")) !== -1) {
        const line = buffer.slice(0, end);
        buffer = buffer.slice(end + 1);
        if (!line.trim()) continue;
        let msg: { type: string; t?: string; seconds?: number; fillers?: number; evaluation?: Evaluation; answerId?: string; error?: string; saved?: boolean };
        try { msg = JSON.parse(line); } catch { continue; }
        if (token !== run.current) return;
        if (msg.type === "heard") { heard = { seconds: msg.seconds ?? 0, fillers: msg.fillers ?? 0 }; setLive((l) => ({ ...l, heard })); }
        if (msg.type === "text") {
          reply += msg.t ?? "";
          const reaction = partialString(reply, "reaction");
          if (reaction) setLive((l) => ({ ...l, reaction: reaction.text }));
          // say the reaction as soon as it's complete, while the scores are still being written
          if (reaction?.complete && !spoke) {
            spoke = true;
            setReacting(true);
            speaking = voice.speak(reaction.text).finally(() => setReacting(false));
          }
        }
        if (msg.type === "silent") {
          setProblem({ message: "We couldn't make out any words. That used 1 answer, but not your Try again. Speak a little louder and answer again.", retry: "record" });
          setStage("problem");
          return;
        }
        if (msg.type === "error") {
          setProblem({ message: msg.error ?? "Something went wrong. Please try again.", retry: msg.saved ? "reuse" : "resend" });
          setStage("problem");
          return;
        }
        if (msg.type === "done" && msg.evaluation && msg.answerId) {
          const evaluation = msg.evaluation, id = msg.answerId;
          setAnswers((list) => [...list.filter((a) => !(a.question_index === index && a.attempt === tryNumber)), {
            id, question_index: index, attempt: tryNumber, status: "done", transcript: null, evaluation,
            // the counts from our code, sent before the coach's reply
            duration_ms: heard ? heard.seconds * 1000 : null, filler_count: heard?.fillers ?? null, created_at: new Date().toISOString(),
          }]);
          finished = true;
          if (!spoke) { setReacting(true); speaking = voice.speak(evaluation.reaction).finally(() => setReacting(false)); }
          playSound("done");
          setStage("feedback");
          void speaking;
        }
      }
    }
    if (token === run.current && !finished) {
      // the stream ended without a result (the connection dropped)
      setStage((s) => {
        if (s === "sending") setProblem({ message: "The coach's reply was cut off. Try again: if your answer was saved, it won't use up another one.", retry: "reuse" });
        return s === "sending" ? "problem" : s;
      });
    }
  }

  async function start(fromFlags: boolean) {
    voice.unlock();
    ++run.current;
    setStage("starting");
    setProblem(null);
    let body: { round?: RoundRow; error?: string } = {};
    try {
      const response = await fetch("/api/qa/rounds", { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ recordingId, difficulty, count, fromFlags }) });
      body = await response.json();
    } catch { /* shown below */ }
    if (!body.round) {
      setProblem({ message: body.error ?? "Could not start the round. Check your connection and try again.", retry: null });
      setStage("setup");
      return;
    }
    if (!fromFlags) setLeft((l) => ({ ...l, roundsLeft: Math.max(0, l.roundsLeft - 1) }));
    const started = { ...body.round, answers: [] };
    setRound(started);
    setAnswers([]);
    setAttempt(1);
    void ask(0, started);
  }

  function progress(body: object) {
    if (round) void fetch(`/api/qa/rounds/${round.id}/progress`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => {});
  }

  function next() {
    voice.stop();
    recorder.cancel();
    if (!round) return;
    setAttempt(1);
    if (index + 1 >= round.questions.length) {
      progress({ finish: true });
      setRound({ ...round, status: "done" });
      ++run.current;
      setStage("summary");
      return;
    }
    progress({ index: index + 1 });
    void ask(index + 1);
  }

  function tryAgain() {
    voice.stop();
    setAttempt(2);
    void getReady();
  }

  async function toggleFlag(answerId: string, text: string) {
    const on = !flagged.has(text);
    setFlagged((s) => { const n = new Set(s); if (on) n.add(text); else n.delete(text); return n; });
    const response = await fetch("/api/qa/flags", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ answerId, on }) }).catch(() => null);
    if (!response?.ok) {
      setFlagged((s) => { const n = new Set(s); if (on) n.delete(text); else n.add(text); return n; }); // put it back
      const body = await response?.json().catch(() => ({})) as { error?: string } | undefined;
      setProblem({ message: body?.error ?? "Couldn't change the flag. Please try again.", retry: null });
    }
  }

  function retry() {
    if (!problem) return;
    if (problem.retry === "record") void getReady();
    else if (problem.retry === "resend" && lastBlob.current) void send(lastBlob.current, attempt);
    else if (problem.retry === "reuse") void send(null, attempt);
  }

  const coachState: CoachState = reacting || voice.speaking ? (stage === "asking" ? "speaking" : "reacting")
    : stage === "recording" ? "listening"
    : stage === "sending" || stage === "starting" ? "thinking"
    : "idle";
  const coachWords: Record<CoachState, string> = {
    idle: "", speaking: "The coach is asking.", listening: "Listening to your answer.", thinking: "The coach is thinking.", reacting: "The coach is replying.",
  };
  const flaggedCount = flagged.size;
  const recordLeft = Math.max(0, Math.ceil(limit - elapsed));

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-5 pt-4 pb-10 sm:px-8">
      <header className="flex items-center justify-between gap-3">
        <Link href={`/history/${recordingId}`} className={buttonVariants({ variant: "ghost" })} onClick={() => { voice.stop(); recorder.cancel(); }}>
          <ArrowLeft /> Exit
        </Link>
        {round && stage !== "setup" && stage !== "summary" && stage !== "starting" && (
          <p className="text-sm font-medium tabular-nums" aria-live="polite">{index + 1} of {round.questions.length}</p>
        )}
        {voice.available ? (
          <Button variant="ghost" size="icon" className="max-sm:size-11" aria-pressed={voice.on} aria-label="Coach's voice"
            onClick={() => voice.setOn(!voice.on)}>
            {voice.on ? <Volume2 /> : <VolumeX />}
          </Button>
        ) : <span className="size-9" aria-hidden="true" />}
      </header>

      <div ref={coachBox} className="mt-4 flex flex-col items-center">
        <Coach state={coachState} className={stage === "setup" ? "size-24 sm:size-40" : "size-36 sm:size-48"} />
        <p role="status" className="sr-only">{coachWords[coachState]}</p>
      </div>

      <main id="main" className="mt-4 flex flex-1 flex-col gap-6">
        {stage === "setup" || stage === "starting" ? (
          <Setup topic={topic} difficulty={difficulty} setDifficulty={setDifficulty} count={sizes.includes(count) ? count : (sizes[sizes.length - 1] ?? 3)}
            setCount={setCount} sizes={sizes} left={left} flaggedCount={flaggedCount} starting={stage === "starting"}
            preferFlagged={startFlagged} onStart={start} problem={problem} focusRef={focusTarget} />
        ) : stage === "summary" && round ? (
          <Summary round={round} answers={answers} flagged={flagged} onFlag={toggleFlag} recordingId={recordingId}
            canStart={left.roundsLeft > 0 && sizes.length > 0} canFlagged={flaggedCount > 0 && flaggedCount <= left.answersLeft}
            onNew={() => { setProblem(null); setStage("setup"); }} onFlagged={() => void start(true)} focusRef={focusTarget} />
        ) : round && question ? (
          <>
            <div className="text-center">
              <p className="text-sm text-muted-foreground">{DIFFICULTIES[round.difficulty].label} · {limit} seconds to answer{attempt === 2 ? " · second try" : ""}</p>
              <h1 ref={focusTarget} tabIndex={-1} dir="auto" className="mx-auto mt-2 max-w-[34ch] text-2xl leading-snug font-semibold text-balance outline-none sm:text-3xl">
                {question.text}
              </h1>
              {voice.available && voice.on && stage === "asking" && (
                <Button variant="ghost" className="mt-2" onClick={() => void getReady()}>Skip to answering</Button>
              )}
            </div>

            {stage === "paused" && (
              <div className="flex flex-wrap justify-center gap-3">
                {latest.has(index) ? (
                  <Button className="h-12 px-6 text-base" onClick={() => { voice.unlock(); setStage("feedback"); }}>See the coach&apos;s reply</Button>
                ) : (
                  <Button className="h-12 px-6 text-base" onClick={() => { voice.unlock(); void ask(index); }}><Mic /> {round.current_index > 0 || answers.length ? "Continue" : "Begin"}</Button>
                )}
                <Button variant="ghost" className="h-12" onClick={next}><SkipForward /> Skip this question</Button>
              </div>
            )}

            {stage === "ready" && (
              <div className="flex flex-col items-center gap-3">
                <p className="text-lg font-medium" aria-live="assertive">Get ready: {Math.max(1, Math.ceil(readySeconds() - elapsed))}</p>
                <div className="flex flex-wrap justify-center gap-3">
                  <Button className="h-12 px-6 text-base" onClick={beginRecording}>Start now</Button>
                  <Button variant="ghost" className="h-12" onClick={notYet}>Not yet</Button>
                </div>
              </div>
            )}

            {stage === "recording" && (
              <div className="flex flex-col items-center gap-4">
                <div className="relative size-40">
                  <svg viewBox="0 0 120 120" className="size-full -rotate-90" aria-hidden="true">
                    <circle cx="60" cy="60" r="54" fill="none" strokeWidth="8" className="stroke-accent" />
                    <circle cx="60" cy="60" r="54" fill="none" strokeWidth="8" strokeLinecap="round" stroke="var(--teal-mark)"
                      strokeDasharray={RING} strokeDashoffset={RING * Math.min(1, elapsed / limit)} />
                  </svg>
                  <p className={cn("absolute inset-0 grid place-items-center text-4xl font-bold tabular-nums tracking-[-0.04em]", recordLeft <= 3 && "beat")}>
                    <span className="sr-only">Seconds left: </span>{recordLeft}
                  </p>
                </div>
                <p className="min-h-6 font-semibold" aria-live="polite">{recordLeft <= WARN_SECONDS ? `${WARN_SECONDS} seconds left. Start wrapping up.` : ""}</p>
                <Button ref={doneButton} className="h-12 px-8 text-base" data-sound="none" onClick={() => void finishAnswer()}>Done</Button>
              </div>
            )}

            {stage === "sending" && (
              <div className="bubble from-coach bg-accent p-6 sm:p-8" aria-live="polite">
                <p className="text-sm text-muted-foreground">
                  {live.heard ? `${live.heard.seconds} seconds · ${live.heard.fillers} filler ${live.heard.fillers === 1 ? "word" : "words"}` : "Listening back to your answer..."}
                </p>
                <p className="mt-2 min-h-14 text-xl leading-snug font-semibold">{live.reaction || "..."}</p>
              </div>
            )}

            {stage === "feedback" && current?.evaluation && (
              <Feedback boxRef={replyBox} answer={current} evaluation={current.evaluation} flagged={flagged.has(question.text)}
                onFlag={() => toggleFlag(current.id, question.text)}
                canRetry={attempt < MAX_ATTEMPTS && current.attempt < MAX_ATTEMPTS && left.answersLeft > 0}
                retryNote={current.attempt < MAX_ATTEMPTS && left.answersLeft === 0 ? "No answers left today for a second try." : null}
                onRetry={tryAgain} onNext={next} last={index + 1 >= round.questions.length} />
            )}

            {stage === "problem" && problem && (
              <div className="space-y-4">
                <p role="alert" className="shake rounded-2xl bg-destructive/10 px-4 py-3 text-destructive">{problem.message}</p>
                <div className="flex flex-wrap gap-3">
                  {problem.retry && (problem.retry !== "record" || left.answersLeft > 0) && (
                    <Button className="h-12 px-6 text-base" onClick={retry}><RotateCcw /> {problem.retry === "record" ? "Answer again" : "Try again"}</Button>
                  )}
                  <Button variant="ghost" className="h-12" onClick={next}><SkipForward /> Skip this question</Button>
                </div>
              </div>
            )}
          </>
        ) : null}
      </main>
    </div>
  );
}

function Setup({ topic, difficulty, setDifficulty, count, setCount, sizes, left, flaggedCount, starting, preferFlagged, onStart, problem, focusRef }: {
  topic: string; difficulty: Difficulty; setDifficulty: (d: Difficulty) => void; count: RoundSize; setCount: (n: RoundSize) => void;
  sizes: RoundSize[]; left: QaLeft; flaggedCount: number; starting: boolean; preferFlagged: boolean;
  onStart: (fromFlags: boolean) => void; problem: Problem | null; focusRef: React.RefObject<HTMLHeadingElement | null>;
}) {
  const canStart = left.roundsLeft > 0 && sizes.length > 0 && !starting;
  const canFlagged = flaggedCount > 0 && flaggedCount <= left.answersLeft && !starting && left.blocked === null;
  const hidden = ROUND_SIZES.filter((n) => !sizes.includes(n));
  return (
    <div className="space-y-5 sm:space-y-7">
      <div className="text-center">
        <h1 ref={focusRef} tabIndex={-1} className="text-3xl font-bold outline-none sm:text-4xl">Ready for questions?</h1>
        <p className="mx-auto mt-2 max-w-[50ch] text-muted-foreground">About your speech on &ldquo;{topic}&rdquo;. The coach asks out loud, you answer out loud.</p>
      </div>
      <div className="space-y-5 rounded-[1.75rem] bg-accent p-5 sm:space-y-6 sm:p-8">
        <div className="space-y-2">
          <p id="qa-level" className="text-sm font-medium">Level</p>
          <Segments options={DIFFICULTY_NAMES.map((d) => [d, DIFFICULTIES[d].label] as const)} value={difficulty} onChange={setDifficulty}
            labelledBy="qa-level" className="flex w-fit flex-wrap rounded-full bg-background p-1" itemClassName="h-10 px-4" />
          <p className="text-muted-foreground">{DIFFICULTIES[difficulty].who}. {DIFFICULTIES[difficulty].seconds} seconds per answer.</p>
        </div>
        <div className="space-y-2">
          <p id="qa-count" className="text-sm font-medium">Questions</p>
          {sizes.length > 0 ? (
            <Segments options={sizes.map((n) => [String(n), String(n)] as const)} value={String(count)} onChange={(v) => setCount(Number(v) as RoundSize)}
              labelledBy="qa-count" className="flex w-fit rounded-full bg-background p-1" itemClassName="h-10 min-w-12" />
          ) : null}
          {hidden.length > 0 && sizes.length > 0 && (
            <p className="text-sm text-muted-foreground">A round of {hidden.join(" or ")} needs more answers than you have left today.</p>
          )}
        </div>
        <p className="text-sm">
          Today: {left.roundsLeft} of {QA_USER_DAILY_ROUNDS} rounds and {left.answersLeft} answers left. Each answer and each second try uses one.
        </p>
      </div>
      {left.blocked && (
        <p className="rounded-2xl bg-destructive/10 px-4 py-3 text-destructive">
          {left.blocked === "off" ? "Q&A practice is switched off right now. Please try again later." : "Learn2Speech has reached its free limit for Q&A today. Please try again tomorrow."}
        </p>
      )}
      {!left.blocked && left.roundsLeft === 0 && (
        <p className="rounded-2xl bg-pair px-4 py-3">You&apos;ve used today&apos;s {QA_USER_DAILY_ROUNDS} rounds. A round opens again 24 hours after you started one.{flaggedCount ? " Flagged questions still work." : ""}</p>
      )}
      {!left.blocked && left.roundsLeft > 0 && sizes.length === 0 && (
        <p className="rounded-2xl bg-pair px-4 py-3">You&apos;ve used today&apos;s answers. They open again 24 hours after each one.</p>
      )}
      {problem && <p role="alert" className="shake rounded-2xl bg-destructive/10 px-4 py-3 text-destructive">{problem.message}</p>}
      <div className={cn("flex flex-wrap justify-center gap-3", preferFlagged && "flex-row-reverse")}>
        <Button className="h-12 px-6 text-base" disabled={!canStart} onClick={() => onStart(false)}>
          {starting ? "Writing your questions..." : `Start ${count} questions`}
        </Button>
        {flaggedCount > 0 && (
          <Button variant="outline" size="lg" className="h-12 px-6" disabled={!canFlagged} onClick={() => onStart(true)}>
            <Flag /> Practice flagged ({flaggedCount})
          </Button>
        )}
      </div>
    </div>
  );
}

function Scores({ evaluation }: { evaluation: Evaluation }) {
  return (
    <ul className="space-y-2">
      {SCORE_PARTS.map(([part, label]) => (
        <li key={part} className="flex items-center justify-between gap-3"><span>{label}</span><Rating rating={evaluation[part]} /></li>
      ))}
    </ul>
  );
}

function Feedback({ boxRef, answer, evaluation, flagged, onFlag, canRetry, retryNote, onRetry, onNext, last }: {
  boxRef: React.RefObject<HTMLDivElement | null>; answer: AnswerRow; evaluation: Evaluation; flagged: boolean; onFlag: () => void; canRetry: boolean; retryNote: string | null;
  onRetry: () => void; onNext: () => void; last: boolean;
}) {
  return (
    <div className="space-y-6">
      <div ref={boxRef} tabIndex={-1} className="say bubble from-coach bg-accent p-6 outline-none sm:p-8">
        <p className="text-xl leading-snug font-semibold">{evaluation.reaction}</p>
      </div>
      <div className="grid gap-6 sm:grid-cols-2">
        <div className="rounded-[1.75rem] bg-accent p-6">
          <h2 className="text-lg font-semibold">How it went</h2>
          <div className="mt-3"><Scores evaluation={evaluation} /></div>
          {answer.duration_ms !== null && (
            <p className="mt-4 text-sm text-muted-foreground">
              {Math.round(answer.duration_ms / 1000)} seconds{answer.filler_count !== null ? ` · ${answer.filler_count} filler ${answer.filler_count === 1 ? "word" : "words"}` : ""}
            </p>
          )}
        </div>
        <div className="rounded-[1.75rem] bg-accent p-6">
          <h2 className="text-lg font-semibold">Next time</h2>
          <p className="mt-3">{evaluation.tip}</p>
        </div>
      </div>
      <div className="bubble from-you on-teal bg-teal p-6 sm:p-8">
        <h2 className="text-sm font-medium">A stronger answer</h2>
        <p className="mt-2 text-lg leading-relaxed">{evaluation.stronger}</p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button className="h-12 px-6 text-base" onClick={onNext}>{last ? "See the summary" : "Next question"}</Button>
        {canRetry && <Button variant="outline" size="lg" className="h-12 px-6" onClick={onRetry}><RotateCcw /> Try again</Button>}
        <Button variant="ghost" className="h-12" aria-pressed={flagged} onClick={onFlag}>
          <Flag className={cn(flagged && "fill-current")} /> {flagged ? "Flagged" : "Flag to practice"}
        </Button>
      </div>
      {retryNote && <p className="text-sm text-muted-foreground">{retryNote}</p>}
    </div>
  );
}

function Summary({ round, answers, flagged, onFlag, recordingId, canStart, canFlagged, onNew, onFlagged, focusRef }: {
  round: RoundRow; answers: AnswerRow[]; flagged: Set<string>; onFlag: (answerId: string, text: string) => void; recordingId: string;
  canStart: boolean; canFlagged: boolean; onNew: () => void; onFlagged: () => void; focusRef: React.RefObject<HTMLHeadingElement | null>;
}) {
  const summary = roundSummary(round.questions.length, answers);
  const latest = latestAnswers(answers);
  return (
    <div className="space-y-8">
      <div className="text-center">
        <p className="text-sm text-muted-foreground">{DIFFICULTIES[round.difficulty].label} round · {summary.answered} of {summary.asked} answered</p>
        <h1 ref={focusRef} tabIndex={-1} className="mx-auto mt-2 max-w-[30ch] text-3xl font-bold text-balance outline-none">{summary.headline}</h1>
        {summary.answered > 0 && (
          <p className="mt-2 text-muted-foreground">
            {summary.fillers} filler {summary.fillers === 1 ? "word" : "words"} in all{summary.averageSeconds !== null ? ` · ${summary.averageSeconds} seconds per answer on average` : ""}
          </p>
        )}
      </div>
      {summary.answered > 0 && (
        <ul className="grid gap-4 sm:grid-cols-3">
          {summary.parts.map((p) => (
            <li key={p.part} className="rounded-[1.75rem] bg-accent p-5">
              <p className="font-semibold">{p.label}</p>
              <p className="mt-1 text-sm text-muted-foreground">{p.strong} strong · {p.okay} okay · {p.weak} needs work</p>
            </li>
          ))}
        </ul>
      )}
      <ol className="space-y-3">
        {round.questions.map((q, i) => {
          const a = latest.get(i);
          return (
            <li key={i} className="rounded-[1.75rem] bg-accent p-5 sm:p-6">
              <p dir="auto" className="font-medium"><span className="text-muted-foreground">{i + 1}.</span> {q.text}</p>
              {a ? (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {SCORE_PARTS.map(([part, label]) => <span key={part} className="flex items-center gap-1.5 text-sm"><span className="sr-only">{label}:</span><Rating rating={a.evaluation[part]} /></span>)}
                  <Button variant="ghost" size="sm" className="ml-auto" aria-pressed={flagged.has(q.text)} onClick={() => onFlag(a.id, q.text)}>
                    <Flag className={cn(flagged.has(q.text) && "fill-current")} /> {flagged.has(q.text) ? "Flagged" : "Flag"}
                  </Button>
                </div>
              ) : <p className="mt-2 text-sm text-muted-foreground">Skipped</p>}
            </li>
          );
        })}
      </ol>
      <p className="text-sm text-muted-foreground">Scores in order: answered the question, reasons and examples, easy to follow.</p>
      <div className="flex flex-wrap justify-center gap-3">
        <Link href={`/history/${recordingId}`} className={buttonVariants({ className: "h-12 px-6 text-base" })}>Back to your results</Link>
        {canStart && <Button variant="outline" size="lg" className="h-12 px-6" onClick={onNew}>New round</Button>}
        {canFlagged && <Button variant="outline" size="lg" className="h-12 px-6" onClick={onFlagged}><Flag /> Practice flagged ({flagged.size})</Button>}
      </div>
    </div>
  );
}
