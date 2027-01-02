"use client";
// The Q&A session (app/questions/[id]): the coach asks a question out loud, a 3-second beat, you answer against a
// countdown, press Done, and the coach reacts (spoken, and with a hop, nod or tilt), then the feedback fills in as
// it's written: scores, an answer checklist, what worked, the one fix, a line said better, a model answer in four
// parts, and a practice step. Flag, Try again (once per question), Next; a summary with a plan at the end.
// Costs and limits: lib/qa/limits.ts and lib/qa/voice-limits.ts. The server does all the checking.
// One screen for both kinds of round: questions about a recording (app/questions/[id]) and interview practice
// (app/interview), which differ only in their setup, checklist, level names and where Exit goes.
import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, AudioLines, Check, ChevronDown, Flag, Mic, Play, RotateCcw, SkipForward, Square, X } from "lucide-react";
import Coach, { type CoachState } from "@/components/qa/coach";
import { useAnswerRecorder } from "@/components/qa/use-answer-recorder";
import { useCoachVoice, type CoachVoice } from "@/components/qa/use-coach-voice";
import VoicePanel from "@/components/qa/voice-panel";
import { Rating } from "@/components/results/impromptu-review";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Segments from "@/components/ui/segments";
import CharacterCount from "@/components/ui/character-count";
import { playSound } from "@/components/ui-sounds";
import { useLeaveWarning } from "@/components/leave-page";
import { countChecks, moodOf, MOOD_WORDS, partialEvaluation, type Mood, type PartialEvaluation } from "@/lib/qa/feedback";
import { QA_USER_DAILY_ROUNDS, sizesThatFit, type QaLeft } from "@/lib/qa/limits";
import { latestAnswers, roundSummary } from "@/lib/qa/summary";
import {
  checksFor, DIFFICULTIES, DIFFICULTY_NAMES, MAX_ATTEMPTS, modelPartsFor, ROUND_SIZES, SCORE_PARTS,
  type AnswerRow, type Check as CheckKey, type Difficulty, type Evaluation, type ModelAnswer, type QaKind, type RoundRow, type RoundSize, type Score,
} from "@/lib/qa/types";
import { INTERVIEW_LEVELS, INTERVIEW_TYPE_NAMES, INTERVIEW_TYPES, MAX_PURPOSE_CHARS, type InterviewType } from "@/lib/interview/bank";
import { cn } from "@/lib/utils";

type Stage = "setup" | "starting" | "paused" | "asking" | "ready" | "recording" | "sending" | "feedback" | "problem" | "summary";
type Problem = { message: string; retry: "record" | "resend" | "reuse" | "start" | null };
type Heard = { seconds: number; fillers: number; text: string };
type Live = { heard: Heard | null; reply: PartialEvaluation | null };

const READY_SECONDS = 3;
const WARN_SECONDS = 10;
const RING = 2 * Math.PI * 54;

// What the rounds are about: one recording, or interview practice (the type is picked on the setup screen)
export type SessionContext =
  | { kind: "speech"; recordingId: string; topic: string | null } // topic: none for Record or Upload without one
  | { kind: "interview"; type: InterviewType | null; purpose: string | null };

export type SessionProps = {
  context: SessionContext;
  round: (RoundRow & { answers: AnswerRow[] }) | null; // an unfinished round to resume, or a finished one to review
  flagged: string[]; // the flagged questions of this speech, or of interview practice
  left: QaLeft;
  startFlagged: boolean;
  below?: ReactNode; // shown under the setup screen (interview: past rounds)
};

// the round's kind, for the parts deep in the screen that differ (checklist, model answer names, level names)
const KindContext = createContext<QaKind>("speech");
const levelsFor = (kind: QaKind) => (kind === "interview" ? INTERVIEW_LEVELS : DIFFICULTIES);

const questionClip = (round: RoundRow, i: number) => ({ text: round.questions[i]?.text ?? "", src: `/api/qa/voice?what=question&round=${round.id}&i=${i}` });

export default function QaSession({ context, round: initial, flagged: initialFlagged, left: initialLeft, startFlagged, below }: SessionProps) {
  const kind = context.kind;
  const exitHref = context.kind === "speech" ? `/history/${context.recordingId}` : "/";
  const [interviewType, setInterviewType] = useState<InterviewType>(context.kind === "interview" ? context.type ?? "college" : "college");
  const [purpose, setPurpose] = useState(context.kind === "interview" ? context.purpose ?? "" : "");
  const voice = useCoachVoice();
  const [voiceOpen, setVoiceOpen] = useState(false);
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
  const [flagError, setFlagError] = useState<{ id: string; message: string } | null>(null);
  const [live, setLive] = useState<Live>({ heard: null, reply: null });
  const [clock, setClock] = useState({ start: 0, now: 0 });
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
  const problemBox = useRef<HTMLDivElement>(null);
  const replyShown = stage === "sending" && Boolean(live.reply?.reaction);
  useEffect(() => {
    if (stage === "recording") doneButton.current?.focus();
    else if (stage === "feedback" || replyShown) replyBox.current?.focus();
    else if (stage === "problem") problemBox.current?.focus();
    else if (["setup", "summary", "asking", "ready", "paused"].includes(stage)) focusTarget.current?.focus();
  }, [stage, index, replyShown]);

  // while you read the feedback, the next question's voice clip loads, so it plays without a wait
  useEffect(() => {
    if (stage === "feedback" && round && index + 1 < round.questions.length) voice.prefetch(questionClip(round, index + 1));
  }, [stage, round, index, voice]);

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
    setLive({ heard: null, reply: null });
    setProblem(null);
    setStage("asking");
    playSound("pop");
    if (r?.questions[i]) await voice.speak(questionClip(r, i));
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
    setLive({ heard: null, reply: null });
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
    let buffer = "", reply = "", spoke = false, finished = false, answerId = "";
    let heard: Heard | null = null;
    // the reaction, spoken once: a device voice as soon as it's written; a natural voice once the server has saved it
    const sayReaction = (text: string) => {
      if (spoke || !text) return;
      spoke = true;
      void voice.speak({ text, src: answerId ? `/api/qa/voice?what=reaction&answer=${answerId}` : undefined });
    };
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += value;
      let end: number;
      while ((end = buffer.indexOf("\n")) !== -1) {
        const line = buffer.slice(0, end);
        buffer = buffer.slice(end + 1);
        if (!line.trim()) continue;
        let msg: { type: string; t?: string; text?: string; seconds?: number; fillers?: number; evaluation?: Evaluation; answerId?: string; error?: string; saved?: boolean };
        try { msg = JSON.parse(line); } catch { continue; }
        if (token !== run.current) return;
        if (msg.type === "heard") {
          heard = { seconds: msg.seconds ?? 0, fillers: msg.fillers ?? 0, text: msg.text ?? "" };
          answerId = msg.answerId ?? "";
          setLive((l) => ({ ...l, heard }));
        }
        if (msg.type === "text") {
          reply += msg.t ?? "";
          const partial = partialEvaluation(reply);
          setLive((l) => ({ ...l, reply: partial }));
          if (partial.reactionDone && !voice.natural) sayReaction(partial.reaction ?? "");
        }
        if (msg.type === "reaction") sayReaction(partialEvaluation(reply).reaction ?? "");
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
          answerId = id;
          setAnswers((list) => [...list.filter((a) => !(a.question_index === index && a.attempt === tryNumber)), {
            id, question_index: index, attempt: tryNumber, status: "done", evaluation,
            // the transcript and counts from our code, sent before the coach's reply
            transcript: heard?.text || current?.transcript || null,
            duration_ms: heard ? heard.seconds * 1000 : null, filler_count: heard?.fillers ?? null, created_at: new Date().toISOString(),
          }]);
          finished = true;
          sayReaction(evaluation.reaction);
          playSound("done");
          setStage("feedback");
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
        body: JSON.stringify(context.kind === "speech" ? { recordingId: context.recordingId, difficulty, count, fromFlags }
          : { kind: "interview", interviewType, purpose, difficulty, count, fromFlags }) });
      body = await response.json();
    } catch { /* shown below */ }
    if (!body.round) {
      setProblem({ message: body.error ?? "Could not start the round. Check your connection and try again.", retry: null });
      setStage("setup");
      return;
    }
    if (!fromFlags && kind === "speech") setLeft((l) => ({ ...l, roundsLeft: Math.max(0, l.roundsLeft - 1) })); // interview rounds use none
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
    setFlagError(null);
    setFlagged((s) => { const n = new Set(s); if (on) n.add(text); else n.delete(text); return n; });
    const response = await fetch("/api/qa/flags", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ answerId, on }) }).catch(() => null);
    if (!response?.ok) {
      setFlagged((s) => { const n = new Set(s); if (on) n.delete(text); else n.add(text); return n; }); // put it back
      const body = await response?.json().catch(() => ({})) as { error?: string } | undefined;
      setFlagError({ id: answerId, message: body?.error ?? "Couldn't change the flag. Please try again." });
    }
  }

  function retry() {
    if (!problem) return;
    if (problem.retry === "record") void getReady();
    else if (problem.retry === "resend" && lastBlob.current) void send(lastBlob.current, attempt);
    else if (problem.retry === "reuse") void send(null, attempt);
  }

  // the coach's mood: as soon as the three scores are written, so it reacts while it starts talking
  const shown: View | null = stage === "feedback" && current?.evaluation ? viewOf(current.evaluation)
    : stage === "sending" && live.reply?.reaction ? viewOfPartial(live.reply) : null;
  const mood: Mood | null = shown?.answered && shown.support && shown.clarity ? moodOf({ answered: shown.answered, support: shown.support, clarity: shown.clarity }) : null;
  const coachState: CoachState = voice.speaking ? "speaking"
    : stage === "recording" ? "listening"
    : (stage === "sending" && !shown) || stage === "starting" ? "thinking"
    : "idle";
  const coachWords: Record<CoachState, string> = {
    idle: "", speaking: "The coach is talking.", listening: "Listening to your answer.", thinking: "The coach is thinking.", reacting: "The coach is replying.",
  };
  const flaggedCount = flagged.size;
  const recordLeft = Math.max(0, Math.ceil(limit - elapsed));
  const feedbackAnswer: Pick<AnswerRow, "transcript" | "duration_ms" | "filler_count"> | null = stage === "feedback" && current ? current
    : live.heard ? { transcript: live.heard.text, duration_ms: live.heard.seconds * 1000, filler_count: live.heard.fillers } : null;

  const canNewRound = (kind === "interview" || left.roundsLeft > 0) && sizes.length > 0;
  return (
    <KindContext value={kind}>
    <div className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-5 pt-4 pb-10 sm:px-8">
      <header className="flex items-center justify-between gap-3">
        <Link href={exitHref} className={buttonVariants({ variant: "ghost" })} onClick={() => { voice.stop(); recorder.cancel(); }}>
          <ArrowLeft /> Exit
        </Link>
        {round && stage !== "setup" && stage !== "summary" && stage !== "starting" && (
          <p className="text-sm font-medium tabular-nums" aria-live="polite">{index + 1} of {round.questions.length}</p>
        )}
        <Button variant="ghost" className="max-sm:h-11" disabled={stage === "ready" || stage === "recording"} onClick={() => setVoiceOpen(true)}>
          <AudioLines /> {voice.on ? "Voice" : "Voice off"}
        </Button>
      </header>
      <VoicePanel voice={voice} open={voiceOpen} onOpenChange={setVoiceOpen} />

      <div ref={coachBox} className="mt-4 flex flex-col items-center">
        {/* keyed on the answer, so the coach's reaction plays once per answer */}
        <Coach key={mood ? `${index}-${attempt}` : "coach"} state={coachState} mood={mood}
          className={stage === "setup" ? "size-24 sm:size-40" : "size-36 sm:size-48"} />
        <p className={cn("min-h-6 text-sm font-semibold", !mood && "invisible")} aria-live="polite">{mood ? MOOD_WORDS[mood] : ""}</p>
        <p role="status" className="sr-only">{coachWords[coachState]}</p>
      </div>

      <main id="main" className="mt-2 flex flex-1 flex-col gap-6">
        {stage === "setup" || stage === "starting" ? (
          <>
          <Setup topic={context.kind === "speech" ? context.topic : null} difficulty={difficulty}
            interview={kind === "interview" ? { type: interviewType, setType: setInterviewType, purpose, setPurpose } : null} setDifficulty={setDifficulty} count={sizes.includes(count) ? count : (sizes[sizes.length - 1] ?? 3)}
            setCount={setCount} sizes={sizes} left={left} flaggedCount={flaggedCount} starting={stage === "starting"}
            preferFlagged={startFlagged} onStart={start} problem={problem} focusRef={focusTarget} voice={voice} onVoice={() => setVoiceOpen(true)} />
          {stage === "setup" && below}
          </>
        ) : stage === "summary" && round ? (
          <Summary round={round} answers={answers} flagged={flagged} onFlag={toggleFlag} flagError={flagError} exitHref={exitHref} voice={voice}
            canStart={canNewRound} canFlagged={flaggedCount > 0 && flaggedCount <= left.answersLeft}
            onNew={() => { setProblem(null); setStage("setup"); }} onFlagged={() => void start(true)} focusRef={focusTarget} />
        ) : round && question ? (
          <>
            <div className="text-center">
              <p className="text-sm text-muted-foreground">{levelsFor(kind)[round.difficulty].label} · {limit} seconds to answer{attempt === 2 ? " · second try" : ""}</p>
              <h1 ref={focusTarget} tabIndex={-1} dir="auto" className="mx-auto mt-2 max-w-[34ch] text-2xl leading-snug font-semibold text-balance outline-none sm:text-3xl">
                {question.text}
              </h1>
              {voice.on && voice.available && stage === "asking" && (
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
                <p className="min-h-6 font-semibold" aria-live="polite">{recordLeft <= WARN_SECONDS ? "Time is almost up. Start wrapping up." : ""}</p>
                <Button ref={doneButton} className="h-12 px-8 text-base" data-sound="none" onClick={() => void finishAnswer()}>Done</Button>
              </div>
            )}

            {stage === "sending" && !shown && (
              <div className="space-y-4" aria-live="polite">
                {live.heard?.text && (
                  <div className="say bubble from-you on-teal bg-teal p-6">
                    <p className="text-sm font-medium">What I heard</p>
                    <p dir="auto" className="mt-1 leading-relaxed">{live.heard.text}</p>
                  </div>
                )}
                <div className="bubble from-coach bg-accent p-6 sm:p-8">
                  <p className="text-sm text-muted-foreground">{live.heard ? "Thinking about your answer..." : "Listening back to your answer..."}</p>
                  <p className="mt-2 text-xl font-semibold" aria-hidden="true">...</p>
                </div>
              </div>
            )}

            {shown && feedbackAnswer && (
              <Feedback boxRef={replyBox} view={shown} answer={feedbackAnswer} limit={limit} done={stage === "feedback"} voice={voice}
                modelClip={stage === "feedback" && current ? { text: current.evaluation?.stronger ?? "", src: `/api/qa/voice?what=model&answer=${current.id}` } : null}
                flagError={flagError && flagError.id === current?.id ? flagError.message : null}
                flagged={flagged.has(question.text)} onFlag={() => current && toggleFlag(current.id, question.text)}
                canRetry={attempt < MAX_ATTEMPTS && (current?.attempt ?? 1) < MAX_ATTEMPTS && left.answersLeft > 0}
                retryNote={(current?.attempt ?? 1) < MAX_ATTEMPTS && left.answersLeft === 0 ? "No answers left today for a second try." : null}
                onRetry={tryAgain} onNext={next} last={index + 1 >= round.questions.length} />
            )}

            {stage === "problem" && problem && (
              <div ref={problemBox} tabIndex={-1} className="space-y-4 outline-none">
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
    </KindContext>
  );
}

// What the feedback shows, from a finished evaluation or from the part of the reply that has arrived so far
type View = {
  reaction?: string; answered?: Score; support?: Score; clarity?: Score;
  checklist?: Partial<Record<CheckKey, boolean>>; wentWell?: string; tip?: string; said?: string; better?: string;
  model: Partial<ModelAnswer>; stronger?: string; next?: string;
};
function viewOf(e: Evaluation): View {
  return { ...e, said: e.fixLine?.said, better: e.fixLine?.better, model: e.model ?? {} };
}
function viewOfPartial(p: PartialEvaluation): View {
  return { ...p };
}

type InterviewSetup = { type: InterviewType; setType: (t: InterviewType) => void; purpose: string; setPurpose: (p: string) => void };

function Setup({ topic, interview, difficulty, setDifficulty, count, setCount, sizes, left, flaggedCount, starting, preferFlagged, onStart, problem, focusRef, voice, onVoice }: {
  topic: string | null; interview: InterviewSetup | null; difficulty: Difficulty; setDifficulty: (d: Difficulty) => void; count: RoundSize; setCount: (n: RoundSize) => void;
  sizes: RoundSize[]; left: QaLeft; flaggedCount: number; starting: boolean; preferFlagged: boolean;
  onStart: (fromFlags: boolean) => void; problem: Problem | null; focusRef: React.RefObject<HTMLHeadingElement | null>;
  voice: CoachVoice; onVoice: () => void;
}) {
  // interview rounds come from our own question bank, so they use none of today's rounds, only answers
  const tooLong = (interview?.purpose.length ?? 0) > MAX_PURPOSE_CHARS; // no maxLength, so a paste is never cut silently
  const canStart = (interview || left.roundsLeft > 0) && sizes.length > 0 && !starting && left.blocked !== "off" && !tooLong;
  const levels = interview ? INTERVIEW_LEVELS : DIFFICULTIES;
  const canFlagged = flaggedCount > 0 && flaggedCount <= left.answersLeft && !starting && left.blocked === null && !tooLong;
  const hidden = ROUND_SIZES.filter((n) => !sizes.includes(n));
  const voiceName = !voice.on ? "Off" : voice.voices.find((v) => v.id === voice.choice)?.name
    ?? (voice.choice.startsWith("device:") ? voice.choice.slice(7) : "This device's voice");
  return (
    <div className="space-y-5 sm:space-y-7">
      <div className="text-center">
        <h1 ref={focusRef} tabIndex={-1} className="text-3xl font-bold outline-none sm:text-4xl">{interview ? "Interview practice" : "Ready for questions?"}</h1>
        <p className="mx-auto mt-2 max-w-[50ch] text-muted-foreground">
          {interview ? "Real interview questions, no speech first." : topic ? <>About your speech on &ldquo;{topic}&rdquo;.</> : "About the speech you just practiced."} The coach asks out loud, you answer out loud.
        </p>
      </div>
      <div className="space-y-5 rounded-[1.75rem] bg-accent p-5 sm:space-y-6 sm:p-8">
        {interview && (
          <>
            <div className="space-y-2">
              <p id="qa-type" className="text-sm font-medium">Interview for</p>
              <Segments options={INTERVIEW_TYPE_NAMES.map((t) => [t, INTERVIEW_TYPES[t].label] as const)} value={interview.type} onChange={interview.setType}
                labelledBy="qa-type" className="grid grid-cols-2 rounded-[1.25rem] bg-background p-1 sm:flex sm:w-fit sm:flex-wrap" itemClassName="h-10 px-4" />
            </div>
            <div className="space-y-2">
              <label htmlFor="qa-purpose" className="text-sm font-medium">What is it for? <span className="font-normal text-muted-foreground">(optional)</span></label>
              <Input id="qa-purpose" value={interview.purpose} onChange={(e) => interview.setPurpose(e.target.value)}
                placeholder="Biology at a state college" aria-describedby={tooLong ? "qa-purpose-count qa-purpose-hint" : "qa-purpose-hint"} autoComplete="off" className="h-11 bg-background text-base" />
              {tooLong && <CharacterCount id="qa-purpose-count" length={interview.purpose.length} max={MAX_PURPOSE_CHARS} />}
              <p id="qa-purpose-hint" className="text-sm text-muted-foreground">Only the coach&apos;s feedback uses it. The questions stay the same.</p>
            </div>
          </>
        )}
        <div className="space-y-2">
          <p id="qa-level" className="text-sm font-medium">Level</p>
          <Segments options={DIFFICULTY_NAMES.map((d) => [d, levels[d].label] as const)} value={difficulty} onChange={setDifficulty}
            labelledBy="qa-level" className="flex w-fit flex-wrap rounded-full bg-background p-1" itemClassName="h-10 px-4" />
          <p className="text-muted-foreground">{levels[difficulty].who}. {DIFFICULTIES[difficulty].seconds} seconds per answer.</p>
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
        {/* phones use the Voice button in the top bar, so Start stays on the first screen */}
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 max-sm:hidden">
          <p><span className="text-sm font-medium">Coach&apos;s voice</span><span className="block text-muted-foreground">{voiceName}</span></p>
          <Button variant="outline" className="bg-background" onClick={onVoice}><AudioLines /> Change</Button>
        </div>
        <p className="text-sm">
          {interview ? `Today: ${left.answersLeft} answers left. Each answer and each second try uses one.`
            : `Today: ${left.roundsLeft} of ${QA_USER_DAILY_ROUNDS} rounds and ${left.answersLeft} answers left. Each answer and each second try uses one.`}
        </p>
      </div>
      {interview && (
        <p className="rounded-2xl bg-pair px-4 py-3">
          Interview answers can be personal. Talk about school, activities and goals, and leave out things you want kept
          private, like health or family details. Your answers&apos; audio and text go to AssemblyAI, which may use them to
          improve its service. <Link href="/privacy" className="font-medium underline underline-offset-2">Privacy Policy</Link>
        </p>
      )}
      {left.blocked && (
        <p className="rounded-2xl bg-destructive/10 px-4 py-3 text-destructive">
          {left.blocked === "off" ? "Q&A practice is switched off right now. Please try again later." : "Learn2Speech has reached its free limit for Q&A today. Please try again tomorrow."}
        </p>
      )}
      {!left.blocked && !interview && left.roundsLeft === 0 && (
        <p className="rounded-2xl bg-pair px-4 py-3">You&apos;ve used today&apos;s {QA_USER_DAILY_ROUNDS} rounds. A round opens again 24 hours after you started one.{flaggedCount ? " Flagged questions still work." : ""}</p>
      )}
      {!left.blocked && (interview || left.roundsLeft > 0) && sizes.length === 0 && (
        <p className="rounded-2xl bg-pair px-4 py-3">You&apos;ve used today&apos;s answers. They open again 24 hours after each one.</p>
      )}
      {problem && <p role="alert" className="shake rounded-2xl bg-destructive/10 px-4 py-3 text-destructive">{problem.message}</p>}
      <div className={cn("flex flex-wrap justify-center gap-3", preferFlagged && "flex-row-reverse")}>
        <Button className="h-12 px-6 text-base" disabled={!canStart} onClick={() => onStart(false)}>
          {starting ? (interview ? "Starting..." : "Writing your questions...") : `Start ${count} questions`}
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

// one line that's still being written shows a soft placeholder instead of jumping in later
const Pending = () => <span className="text-muted-foreground" aria-hidden="true">...</span>;

function Tick({ met, label, note }: { met: boolean | undefined; label: string; note?: string }) {
  return (
    <li className="flex gap-2.5">
      {met === undefined ? <span className="mt-0.5 size-5 shrink-0 rounded-full bg-background" aria-hidden="true" />
        : met ? <Check className="mt-0.5 size-5 shrink-0 text-green-800 dark:text-green-400" aria-hidden="true" />
        : <X className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden="true" />}
      <span>
        <span className="sr-only">{met === undefined ? "Checking: " : met ? "Done: " : "Not yet: "}</span>{label}
        {note && <span className="block text-sm text-muted-foreground">{note}</span>}
      </span>
    </li>
  );
}

function ModelParts({ model, stronger }: { model: Partial<ModelAnswer>; stronger?: string }) {
  const parts = modelPartsFor(useContext(KindContext));
  const hasParts = parts.some(([key]) => model[key]);
  if (!hasParts) return <p className="mt-2 text-lg leading-relaxed">{stronger || <Pending />}</p>;
  return (
    <ol className="mt-3 space-y-3">
      {parts.map(([key, label, hint]) => (
        <li key={key} className="grid gap-x-4 sm:grid-cols-[7.5rem_1fr]">
          <p className="text-sm font-semibold">{label}<span className="block font-normal opacity-80 max-sm:inline max-sm:before:content-['_·_']">{hint}</span></p>
          <p className="text-lg leading-relaxed">{model[key] || <Pending />}</p>
        </li>
      ))}
    </ol>
  );
}

function HearButton({ voice, clip, label }: { voice: CoachVoice; clip: { text: string; src: string } | null; label: string }) {
  const [playing, setPlaying] = useState(false);
  if (!clip || !voice.available) return null;
  return (
    <Button variant="ghost" size="sm" className="h-10" aria-label={playing ? `Stop: ${label}` : `Hear it: ${label}`}
      onClick={() => {
        if (playing) { voice.stop(); return; }
        setPlaying(true);
        void voice.speak(clip, voice.choice, true).finally(() => setPlaying(false));
      }}>
      {playing ? <Square /> : <Play />} {playing ? "Stop" : "Hear it"}
    </Button>
  );
}

function Feedback({ boxRef, view, answer, limit, done, voice, modelClip, flagged, flagError, onFlag, canRetry, retryNote, onRetry, onNext, last }: {
  boxRef: React.RefObject<HTMLDivElement | null>; view: View; answer: Pick<AnswerRow, "transcript" | "duration_ms" | "filler_count">; limit: number;
  done: boolean; voice: CoachVoice; modelClip: { text: string; src: string } | null; flagged: boolean; flagError: string | null; onFlag: () => void;
  canRetry: boolean; retryNote: string | null; onRetry: () => void; onNext: () => void; last: boolean;
}) {
  const counted = countChecks(answer.duration_ms, answer.filler_count, limit);
  const checks = checksFor(useContext(KindContext));
  const quote = view.said && view.better ? view.said : null;
  return (
    <div className="space-y-5" aria-busy={!done}>
      <div ref={boxRef} tabIndex={-1} className="say bubble from-coach bg-accent p-6 outline-none sm:p-8">
        <p className="text-xl leading-snug font-semibold">{view.reaction}</p>
      </div>

      {answer.transcript && (
        <details className="group rounded-[1.75rem] bg-accent px-6 py-4">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-md font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
            What you said <ChevronDown className="size-5 transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <p dir="auto" className="mt-3 leading-relaxed text-muted-foreground"><Highlight text={answer.transcript} part={quote} /></p>
        </details>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <section className="rounded-[1.75rem] bg-accent p-6">
          <h2 className="text-lg font-semibold">How it went</h2>
          <ul className="mt-3 space-y-2">
            {SCORE_PARTS.map(([part, label]) => (
              <li key={part} className="flex items-center justify-between gap-3"><span>{label}</span>{view[part] ? <Rating rating={view[part]} /> : <Pending />}</li>
            ))}
          </ul>
          {answer.duration_ms !== null && (
            <p className="mt-4 text-sm text-muted-foreground">
              {Math.round(answer.duration_ms / 1000)} of {limit} seconds{answer.filler_count !== null ? ` · ${answer.filler_count} filler ${answer.filler_count === 1 ? "word" : "words"}` : ""}
            </p>
          )}
        </section>
        <section className="rounded-[1.75rem] bg-accent p-6">
          <h2 className="text-lg font-semibold">Answer checklist</h2>
          <ul className="mt-3 space-y-2">
            {checks.map((c) => <Tick key={c.key} met={view.checklist?.[c.key]} label={c.label} />)}
            {counted.map((c) => <Tick key={c.key} met={c.met} label={c.label} note={c.note} />)}
          </ul>
        </section>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <section className="rounded-[1.75rem] bg-accent p-6">
          <h2 className="text-lg font-semibold">What worked</h2>
          <p className="mt-2">{view.wentWell || <Pending />}</p>
        </section>
        <section className="rounded-[1.75rem] bg-accent p-6">
          <h2 className="text-lg font-semibold">Fix this first</h2>
          <p className="mt-2">{view.tip || <Pending />}</p>
          {view.said && (
            <div className="mt-4 space-y-2 text-sm">
              <p><span className="font-semibold">You said:</span> <q className="text-muted-foreground">{view.said}</q></p>
              <p><span className="font-semibold">Try:</span> <q>{view.better || "..."}</q></p>
            </div>
          )}
        </section>
      </div>

      <section className="bubble from-you on-teal bg-teal p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">A model answer</h2>
          {done && <HearButton voice={voice} clip={modelClip} label="the model answer" />}
        </div>
        <ModelParts model={view.model} stronger={view.stronger} />
      </section>

      <section className="rounded-[1.75rem] bg-pair p-6">
        <h2 className="text-lg font-semibold">Practice this</h2>
        <p className="mt-2">{view.next || (done ? "Answer it again out loud, using the model answer's four parts in your own words." : <Pending />)}</p>
      </section>

      {done ? (
        <div className="flex flex-wrap items-center gap-3">
          <Button className="h-12 px-6 text-base" onClick={onNext}>{last ? "See the summary" : "Next question"}</Button>
          {canRetry && <Button variant="outline" size="lg" className="h-12 px-6" onClick={onRetry}><RotateCcw /> Try again</Button>}
          <Button variant="ghost" className="h-12" aria-pressed={flagged} onClick={onFlag}>
            <Flag className={cn(flagged && "fill-current")} /> {flagged ? "Flagged" : "Flag to practice"}
          </Button>
        </div>
      ) : <p className="text-sm text-muted-foreground" role="status">The coach is still writing...</p>}
      {done && flagError && <p role="alert" className="text-sm text-destructive dark:text-red-300">{flagError}</p>}
      {done && retryNote && <p className="text-sm text-muted-foreground">{retryNote}</p>}
    </div>
  );
}

// the transcript with the quoted words marked, when they're found in it
function Highlight({ text, part }: { text: string; part: string | null }) {
  const at = part ? text.toLowerCase().indexOf(part.toLowerCase()) : -1;
  if (!part || at === -1) return <>{text}</>;
  return <>{text.slice(0, at)}<mark className="rounded bg-primary/15 px-0.5 text-foreground">{text.slice(at, at + part.length)}</mark>{text.slice(at + part.length)}</>;
}

function Summary({ round, answers, flagged, onFlag, flagError, exitHref, voice, canStart, canFlagged, onNew, onFlagged, focusRef }: {
  round: RoundRow; answers: AnswerRow[]; flagged: Set<string>; onFlag: (answerId: string, text: string) => void; flagError: { id: string; message: string } | null; exitHref: string; voice: CoachVoice;
  canStart: boolean; canFlagged: boolean; onNew: () => void; onFlagged: () => void; focusRef: React.RefObject<HTMLHeadingElement | null>;
}) {
  const limit = DIFFICULTIES[round.difficulty].seconds;
  const kind = useContext(KindContext);
  const summary = roundSummary(round.questions.length, answers, round.difficulty, limit, kind);
  const latest = latestAnswers(answers);
  return (
    <div className="space-y-8">
      <div className="text-center">
        <p className="text-sm text-muted-foreground">{levelsFor(kind)[round.difficulty].label} round · {summary.answered} of {summary.asked} answered</p>
        <h1 ref={focusRef} tabIndex={-1} className="mx-auto mt-2 max-w-[30ch] text-3xl font-bold text-balance outline-none">{summary.headline}</h1>
        {summary.answered > 0 && (
          <p className="mt-2 text-muted-foreground">
            {summary.fillers} filler {summary.fillers === 1 ? "word" : "words"} in all{summary.averageSeconds !== null ? ` · ${summary.averageSeconds} of ${limit} seconds per answer on average` : ""}
          </p>
        )}
      </div>

      {summary.plan.length > 0 && (
        <section className="on-teal rounded-[1.75rem] bg-teal p-6 sm:p-8">
          <h2 className="text-xl font-semibold">Your plan for next time</h2>
          <ol className="mt-4 space-y-4">
            {summary.plan.map((p, i) => (
              <li key={p.title} className="flex gap-4">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-background/15 font-bold tabular-nums" aria-hidden="true">{i + 1}</span>
                <span><span className="block font-semibold">{p.title}</span><span className="block leading-relaxed opacity-90">{p.detail}</span></span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {summary.checks.length > 0 && (
        <section className="rounded-[1.75rem] bg-accent p-6 sm:p-8">
          <h2 className="text-xl font-semibold">Answer checklist, this round</h2>
          <p className="mt-1 text-sm text-muted-foreground">How many answers did each one. Weakest first.</p>
          <ul className="mt-4 space-y-3">
            {summary.checks.map((c) => (
              <li key={c.key}>
                <div className="flex items-baseline justify-between gap-3"><span>{c.label}</span><span className="shrink-0 text-sm font-semibold tabular-nums">{c.met} of {c.of}</span></div>
                <div className="mt-1 h-2 rounded-full bg-background" aria-hidden="true">
                  <div className="h-2 rounded-full bg-(--teal-mark)" style={{ width: `${(c.met / c.of) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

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

      <section>
        <h2 className="text-xl font-semibold">Every answer</h2>
        <p className="mt-1 text-sm text-muted-foreground">Open one to see what you said, what to fix and its model answer.</p>
        <ol className="mt-4 space-y-3">
          {round.questions.map((q, i) => {
            const a = latest.get(i);
            const e = a?.evaluation;
            return (
              <li key={i} className="rounded-[1.75rem] bg-accent">
                {a && e ? (
                  <details className="group">
                    <summary className="cursor-pointer list-none rounded-[1.75rem] p-5 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:p-6">
                      <span className="flex items-start justify-between gap-3">
                        <span dir="auto" className="min-w-0 font-medium wrap-anywhere"><span className="text-muted-foreground">{i + 1}.</span> {q.text}</span>
                        <ChevronDown className="mt-0.5 size-5 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
                      </span>
                      <span className="mt-3 flex flex-wrap items-center gap-2">
                        {SCORE_PARTS.map(([part, label]) => <span key={part} className="flex items-center gap-1.5 text-sm"><span className="text-muted-foreground">{label}:</span><Rating rating={e[part]} /></span>)}
                      </span>
                    </summary>
                    <div className="space-y-4 px-5 pb-5 sm:px-6 sm:pb-6">
                      {a.transcript && <p dir="auto" className="leading-relaxed text-muted-foreground"><span className="font-semibold text-foreground">You said: </span><Highlight text={a.transcript} part={e.fixLine?.said ?? null} /></p>}
                      {e.wentWell && <p><span className="font-semibold">What worked: </span>{e.wentWell}</p>}
                      <p><span className="font-semibold">Fix this first: </span>{e.tip}</p>
                      {e.fixLine && <p className="text-sm"><span className="font-semibold">Instead of</span> <q>{e.fixLine.said}</q><span className="font-semibold">, try</span> <q>{e.fixLine.better}</q></p>}
                      <div className="bubble from-you on-teal bg-teal p-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-semibold">A model answer</p>
                          <HearButton voice={voice} clip={{ text: e.stronger, src: `/api/qa/voice?what=model&answer=${a.id}` }} label={`the model answer to question ${i + 1}`} />
                        </div>
                        <ModelParts model={e.model ?? {}} stronger={e.stronger} />
                      </div>
                      {e.next && <p><span className="font-semibold">Practice this: </span>{e.next}</p>}
                      <Button variant="ghost" size="sm" aria-pressed={flagged.has(q.text)} onClick={() => onFlag(a.id, q.text)}>
                        <Flag className={cn(flagged.has(q.text) && "fill-current")} /> {flagged.has(q.text) ? "Flagged" : "Flag to practice"}
                      </Button>
                      {flagError?.id === a.id && <p role="alert" className="text-sm text-destructive dark:text-red-300">{flagError.message}</p>}
                    </div>
                  </details>
                ) : (
                  <div className="p-5 sm:p-6">
                    <p dir="auto" className="font-medium wrap-anywhere"><span className="text-muted-foreground">{i + 1}.</span> {q.text}</p>
                    <p className="mt-2 text-sm text-muted-foreground">Skipped</p>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </section>

      <div className="flex flex-wrap justify-center gap-3">
        <Link href={exitHref} className={buttonVariants({ className: "h-12 px-6 text-base" })}>{kind === "interview" ? "Done" : "Back to your results"}</Link>
        {canStart && <Button variant="outline" size="lg" className="h-12 px-6" onClick={onNew}>New round</Button>}
        {canFlagged && <Button variant="outline" size="lg" className="h-12 px-6" onClick={onFlagged}><Flag /> Practice flagged ({flagged.size})</Button>}
      </div>
    </div>
  );
}
