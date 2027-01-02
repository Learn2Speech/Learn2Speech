"use client";
// Record a speech with the microphone, listen back, then send it through the same
// upload + analyze steps as the Upload page. Recording is saved as MP4 audio when the
// browser can (Chrome, Edge, Safari), otherwise as WebM (Firefox). Both are allowed by
// validateAudio and the storage bucket (WebM needs migration 0006).
//
// The recorder behind two pages (one component, so recording, clock and upload behave the same on both):
//   /record     Free practice - say whatever you want, the clock counts up. Adding a topic is optional: it
//                   tunes the pace target and adds topic tips (components/topic).
//   /impromptu  Impromptu     - get a random topic from our built-in list, pick a length (0:30 to 5:00), optionally take
//                   30 seconds to think (recording starts by itself after), then the clock counts DOWN and
//                   warns you near the end. "Time signals" (off unless switched on) adds green, yellow and red
//                   cards to the dial (lib/timer/signals.ts). The topic and length are saved with the recording (migration 0008)
//                   so the feedback can also judge staying on topic, structure and use of time.
//
// Extras on this page (each lives in its own folder):
//   components/topic       - the typed topic, its popups and the kind of speech (free practice)
//   components/record/practice-options - the "Options" drawer: everything not needed before pressing Record
//   components/script      - a pasted script, compared with what you said (free practice)
//   components/live-fillers - the optional live filler counter while recording (both modes)
//   components/redo        - /record?redo=<id>: record an earlier speech again, then compare the two takes
//   components/practice    - the shared "Get feedback" step that sends all of the above
import VoiceRays from "@/components/voice-rays";
import {reducedMotion} from "@/components/motion";
import {useCallback, useEffect, useRef, useState, useSyncExternalStore} from "react";
import {setSetting, useSetting} from "@/components/settings/use-setting";
import {CalendarDays, Mic, Minus, Plus, Shuffle, Square, Trash2} from "lucide-react";
import {AuthMessage} from "@/components/auth/auth-card";
import PageHeader from "@/components/page-header";
import SwitchToggle from "@/components/ui/switch-toggle";
import PracticeSwitch from "@/components/practice-switch";
import {Button} from "@/components/ui/button";
import Waiting from "@/components/upload/waiting";
import SpeechSetup from "@/components/topic/speech-setup";
import ScriptBar, {ScriptReader} from "@/components/script/script-bar";
import {useScript} from "@/components/script/use-script";
import LiveFillerToggle, {LiveFillerOn} from "@/components/live-fillers/live-filler-toggle";
import LiveFillerCounter from "@/components/live-fillers/live-filler-counter";
import {useLiveFillers} from "@/components/live-fillers/use-live-fillers";
import RedoBanner from "@/components/redo/redo-banner";
import {useRedo} from "@/components/redo/use-redo";
import FilePreview from "@/components/practice/file-preview";
import {useLeaveWarning} from "@/components/leave-page";
import {useGetFeedback} from "@/components/practice/use-get-feedback";
import VolumeBars, {RestingBars} from "@/components/record/volume-bars";
import PracticeOptions from "@/components/record/practice-options";
import MicCheck from "@/components/record/mic-check";
import {micProblem, MicPermissionNote, useMicPermission} from "@/components/record/mic-permission";
import {useImpromptuIntro} from "@/components/impromptu/impromptu-intro";
import TopicReel from "@/components/impromptu/topic-reel";
import {useToday} from "@/components/daily/use-today";
import {DAILY_LENGTH, dailyTopic} from "@/lib/daily/daily-topic";
import {formatClock, LENGTH_STEP, MAX_LENGTH, MIN_LENGTH, randomTopic, type ImpromptuInfo, type SpeechLength} from "@/lib/impromptu/topics";
import {holdSounds, playSound} from "@/components/ui-sounds";
import {LimitReached, RunsLow, useUsage} from "@/components/usage/runs-left";
import {cn} from "@/lib/utils";
import {useSpaceShortcut} from "@/components/record/use-space-shortcut";
import QaAsk from "@/components/qa/qa-ask";
import {useMemorizeScript} from "@/components/memorize/use-memorize-script";
import {cardSentence, signalAt, wrapUpWindow} from "@/lib/timer/signals";
import {CardBadge} from "@/components/timer/time-card";
import HelpTip from "@/components/help/help-tip";

// stop automatically so a forgotten recording can't grow past the 50 MB upload limit
const MAX_SECONDS = 10 * 60;
// impromptu: thinking time before recording starts, and how far past the target you may go before it stops
const THINK_SECONDS = 30;
const GRACE_SECONDS = 30;
// a short speech gets a shorter grace period (half its length, at most 30 seconds)
const graceFor = (target: number) => Math.min(GRACE_SECONDS, target / 2);

// The formats we can save, in order of preference: MP4 first because every bucket already
// accepts it, then WebM for browsers that can't record MP4. The extension becomes the file name's ending.
const FORMATS = [
    {type: "audio/mp4", extension: "m4a"},
    {type: "audio/webm", extension: "webm"},
];

// The first format this browser can record, or undefined if it can't record any of them
function pickFormat() {
    if (typeof MediaRecorder === "undefined") return undefined;
    return FORMATS.find((f) => MediaRecorder.isTypeSupported(f.type));
}

export type Mode = "free" | "impromptu";
type Phase = "idle" | "thinking" | "recording";

export default function PracticeRecorder({mode}: {mode: Mode}) {
    // /record?redo=<id>: the earlier take being redone (components/redo). Its settings fill in below until
    // the speaker changes them, and "Stop redoing" puts everything back to normal.
    const redoFlow = useRedo();
    const earlier = redoFlow.redo;
    const [phase, setPhase] = useState<Phase>("idle");
    // when the current phase started, the latest clock tick, and how many seconds the phase may run
    const [phaseStart, setPhaseStart] = useState(0);
    const [now, setNow] = useState(0);
    const [limit, setLimit] = useState(MAX_SECONDS);
    const [file, setFile] = useState<File | null>(null);
    const [message, setMessage] = useState("");
    const [busy, setBusy] = useState(false);
    const rays = useRef<SVGSVGElement>(null); // the lines around the dial, moved by your voice
    const usage = useUsage(); // runs left today (components/usage)
    const recorderRef = useRef<MediaRecorder | null>(null);
    // the live microphone, kept while recording so the volume bars can listen to it
    const [stream, setStream] = useState<MediaStream | null>(null);

    // impromptu choices
    const [pickedTopic, setTopic] = useState("");
    const [pickedLength, setLength] = useState<SpeechLength | null>(null);
    const savedLength = Number(useSetting("speech_length")) || null; // the length you picked last time
    // Topic of the day (lib/daily/daily-topic.ts): /impromptu?daily=1 starts on it, and the topic box can switch to
    // it. It runs for DAILY_LENGTH unless the speaker changes the length.
    const today = useToday();
    const todays = mode === "impromptu" && today ? dailyTopic(today) : "";
    const wantsDaily = useSyncExternalStore(noSubscribe, wantsDailyFromUrl, () => false);
    const topic = pickedTopic || earlier?.impromptu?.topic || (wantsDaily ? todays : "");
    const length: SpeechLength = pickedLength ?? earlier?.impromptu?.targetSeconds ?? (todays && topic === todays ? DAILY_LENGTH : savedLength ?? 120);
    const thinkFirst = useSetting("think_first") !== "off";
    const timeSignals = useSetting("time_signals") === "on";
    // the topic + length the current take was recorded with (null for free practice). Saved with the
    // recording, so changing the choices afterwards can't mislabel a take.
    const [take, setTake] = useState<ImpromptuInfo | null>(null);

    // free practice: a pasted script (components/script); a redo brings back the earlier take's script
    // /record?memorize=1 brings the script from Memorize mode, folded away so the take is from memory
    const fromMemory = useMemorizeScript();
    const scriptFlow = useScript(earlier ? earlier.script : fromMemory ?? undefined);
    const fromMemoryNow = Boolean(fromMemory) && scriptFlow.script === fromMemory;
    // the typed topic, its popups, and the "Get feedback" step (impromptu takes ignore the typed topic and script)
    const topicFlow = useGetFeedback({
        file, impromptu: take, script: scriptFlow.script, redoOf: earlier?.id ?? null,
        redoTopic: earlier && !earlier.impromptu ? earlier.topic : undefined,
        redoType: earlier && !earlier.impromptu ? earlier.speechType : undefined,
        setBusy, setMessage, onSent: clearTake,
    });
    // impromptu: the "how it works" popup, shown once per device and again from its button
    // closing it (with a click, so the reel's ticks can play) draws the first topic
    const intro = useImpromptuIntro(() => { if (!topic) setTopic(randomTopic()); });
    // the mic check popup, opened by its button (not on page load)
    const [micOpen, setMicOpen] = useState(false);
    // whether the browser will ask for the microphone, already allows it, or blocks it
    const micPermission = useMicPermission();
    // the live filler counter: starts ON for Impromptu, OFF for free practice, and the switch changes it.
    // Listens only while recording (components/live-fillers)
    const live = useLiveFillers(phase === "recording", {presetOn: mode === "impromptu", mode});

    // true once the user has left the page, so a mic allowed after leaving gets switched straight off
    const leftRef = useRef(false);

    // turn the microphone off if the user leaves the page mid-recording (or mid-thinking)
    useEffect(() => {
        leftRef.current = false;
        return () => {
            leftRef.current = true;
            holdSounds(false);
            recorderRef.current?.stream.getTracks().forEach((t) => t.stop());
            // the page stays in memory: without this, coming back would try to record with the mic that was just turned off
            setPhase((p) => (p === "thinking" ? "idle" : p));
        };
    }, []);
    useLeaveWarning(phase !== "idle" || file !== null);

    // Starts the recorder that start() already set up (right away, or when thinking time ends)
    const beginRecording = useCallback((target: number | null) => {
        const recorder = recorderRef.current;
        if (!recorder || recorder.state !== "inactive") return;
        holdSounds(true); // interface sounds stay out of the recording
        recorder.start();
        const t = Date.now();
        setPhaseStart(t);
        setNow(t);
        setLimit(target === null ? MAX_SECONDS : Math.min(MAX_SECONDS, target + graceFor(target)));
        setPhase("recording");
    }, []);

    function stopRecording() {
        const recorder = recorderRef.current;
        if (recorder && recorder.state !== "inactive") recorder.stop();
    }

    // The clock: ticks while thinking or recording. Measured from the start time (not by counting ticks)
    // so it stays right even if a background tab slows the timer down. When the phase's time is up,
    // thinking turns into recording and recording stops.
    useEffect(() => {
        if (phase === "idle") return;
        const timer = setInterval(() => {
            const t = Date.now();
            setNow(t);
            if ((t - phaseStart) / 1000 < limit) return;
            if (phase === "thinking") beginRecording(take?.targetSeconds ?? null);
            else stopRecording();
        }, 250);
        return () => clearInterval(timer);
    }, [phase, phaseStart, limit, take, beginRecording]);

    // Throws away the last take (used when the topic, length or mode changes, so a take always matches what's on screen)
    function clearTake() {
        setFile(null);
        setNow(0);
        setPhaseStart(0);
    }

    function newTopic() {
        setTopic(randomTopic(topic));
        setMessage("");
        clearTake();
    }

    function todaysTopic() {
        setTopic(todays);
        setMessage("");
        clearTake();
    }

    // one start at a time: a quick second press would open a second microphone that nothing turns off
    const startingRef = useRef(false);
    async function start() {
        if (startingRef.current) return;
        startingRef.current = true;
        try { await openMicAndStart(); } finally { startingRef.current = false; }
    }

    async function openMicAndStart() {
        setMessage("");
        clearTake();
        const impromptu: ImpromptuInfo | null = mode === "impromptu" && topic ? {topic, targetSeconds: length} : null;
        if (mode === "impromptu" && !impromptu) return;
        const format = pickFormat();
        if (!navigator.mediaDevices || !format) {
            setMessage("This browser can't record audio. Try the latest Chrome, Safari, Edge or Firefox, or upload a file instead.");
            return;
        }
        let stream: MediaStream;
        try {
            stream = await navigator.mediaDevices.getUserMedia({audio: true});
        } catch (err) {
            setMessage(micProblem(err));
            return;
        }
        // they left while the "allow microphone?" prompt was open: don't leave the mic on
        if (leftRef.current) {
            stream.getTracks().forEach((t) => t.stop());
            return;
        }
        let recorder: MediaRecorder;
        try {
            recorder = new MediaRecorder(stream, {mimeType: format.type});
        } catch {
            stream.getTracks().forEach((t) => t.stop());
            setMessage("This browser can't record audio. Try the latest Chrome, Safari, Edge or Firefox, or upload a file instead.");
            return;
        }
        const chunks: Blob[] = [];
        recorder.ondataavailable = (e) => chunks.push(e.data);
        recorder.onstop = () => {
            stream.getTracks().forEach((t) => t.stop());
            setStream(null);
            holdSounds(false);
            if (!leftRef.current) playSound("stop"); // here and not on the press, so it isn't in the recording
            // plain type (no ";codecs=..." suffix) so it matches validateAudio's allowed list
            const prefix = impromptu ? "impromptu" : "recording";
            const recorded = new File(chunks, `${prefix}-${new Date().toISOString().slice(0, 16).replace("T", " ")}.${format.extension}`, {type: format.type});
            setFile(recorded);
            setNow(Date.now());
            setPhase("idle");
        };
        // The mic is asked for BEFORE thinking time, so the "allow microphone?" prompt doesn't eat into it
        // and recording can start the instant thinking ends. Nothing is recorded while thinking.
        recorderRef.current = recorder;
        setTake(impromptu);
        setStream(stream);
        if (impromptu && thinkFirst) {
            const t = Date.now();
            setPhaseStart(t);
            setNow(t);
            setLimit(THINK_SECONDS);
            setPhase("thinking");
        } else {
            // the start sound is still playing: let it finish before the microphone records
            await new Promise((done) => setTimeout(done, 200));
            if (leftRef.current) return;
            beginRecording(impromptu?.targetSeconds ?? null);
        }
    }

    // Leave thinking time without recording: mic off, back to the start
    function cancelThinking() {
        recorderRef.current?.stream.getTracks().forEach((t) => t.stop());
        recorderRef.current = null;
        setStream(null);
        setPhase("idle");
        clearTake();
    }

    // Space starts and stops recording (components/record/use-space-shortcut.ts). Never "Record again": that
    // would throw away a finished take, so it does nothing once there is one. The stop sound plays from onstop.
    const space = useSpaceShortcut(() => {
        if (busy) return false;
        if (phase === "recording") { stopRecording(); return true; }
        if (phase === "thinking") { beginRecording(take?.targetSeconds ?? null); return true; }
        if (file || (mode === "impromptu" && !topic)) return false;
        void start();
        playSound("start");
        return true;
    });
    // the mic seems silent while recording (components/record/volume-bars.tsx)
    const [quiet, setQuiet] = useState(false);

    const working = message.startsWith("Analyzing");
    const elapsed = Math.max(0, Math.floor((now - phaseStart) / 1000));
    const thinking = phase === "thinking";
    const recording = phase === "recording";
    const active = thinking || recording;
    const impromptuMode = mode === "impromptu";

    // What the big number says and how it looks
    let clock = formatClock(elapsed);
    let clockTone: DialTone = "calm";
    let status = ""; // short line under the clock, also read out by screen readers when it changes
    if (thinking) {
        clock = formatClock(THINK_SECONDS - elapsed);
        status = "Thinking time. Recording starts by itself when it hits 0:00.";
    } else if (take && (recording || file)) {
        const left = take.targetSeconds - elapsed;
        const warnAt = wrapUpWindow(take.targetSeconds);
        if (recording) {
            clock = left >= 0 ? formatClock(left) : `+${formatClock(-left)}`;
            if (left <= 0) {
                clockTone = "over";
                status = `Time's up. Finish your sentence (stops in ${formatClock(graceFor(take.targetSeconds) + left)}).`;
            } else if (left <= warnAt) {
                clockTone = "soon";
                status = `${left} seconds left. Start wrapping up.`;
            } else {
                status = `Speaking. ${formatClock(take.targetSeconds)} to fill.`;
            }
        } else {
            clock = formatClock(elapsed);
            status = `You spoke for ${formatClock(elapsed)} of ${formatClock(take.targetSeconds)}.`;
        }
    }
    // the last three seconds of thinking time tick, so you know it's about to record without watching the clock
    const countdown = thinking ? THINK_SECONDS - elapsed : 0;
    useEffect(() => { if (countdown >= 1 && countdown <= 3) playSound("tick", 1 - countdown / 4); }, [countdown]);

    // the time card to show on the dial right now, with "Time signals" on (only while speaking)
    const signal = timeSignals && recording && take ? signalAt(elapsed, take.targetSeconds) : null;
    // the screen-reader version only changes at the warning steps, not every second; with cards, once per card
    const announce = signal?.card
        ? `${cardSentence(signal.card, signal.word)}${signal.card === "red" ? " Finish your sentence." : ""}`
        : status.replace(/\d+ seconds left/, "Less than a minute left").replace(/\(stops in .*\)/, "");

    return (
        <main className="flex w-full flex-1 flex-col py-6 sm:py-10">
            {/* Impromptu: the first visit explains the mode, and closing that spins in the first topic */}
            {mode === "impromptu" && intro.dialog}
            <MicCheck open={micOpen} onClose={() => setMicOpen(false)} />
            {topicFlow.dialogs}
            {scriptFlow.dialog}
            <PracticeSwitch current={impromptuMode ? "/impromptu" : "/record"} />
            <PageHeader title={impromptuMode ? "Impromptu speaking" : "Record a practice run"} />
            {/* While it's saving and analyzing, the recorder is swapped for the same waiting screen as Upload */}
            {busy && file ? (
                <Waiting stage={working ? 1 : 0} fileName={file.name} progress={topicFlow.progress} />
            ) : (
                // one column: what the speech is, the clock with your voice level, one button. The rest is in Options.
                    <div className="mx-auto flex w-full max-w-3xl min-w-0 flex-1 flex-col items-center justify-center gap-5 text-center sm:gap-6">
                        {usage?.blocked && !active && <LimitReached usage={usage} />}
                        {redoFlow.redo && <div className="w-full text-left"><RedoBanner redo={redoFlow.redo} onCancel={redoFlow.cancel} locked={active} /></div>}
                        {!impromptuMode && (!file || active) && (
                            <SpeechSetup topic={topicFlow.topic} onChange={topicFlow.ask} onRemove={topicFlow.removeTopic}
                                speechType={topicFlow.speechType} onSpeechType={topicFlow.setSpeechType} locked={active} />
                        )}
                        {impromptuMode && (
                            <ImpromptuTopic topic={topic} drawn={!!pickedTopic} onNewTopic={newTopic} locked={active}
                                day={todays ? today : null} isToday={!!todays && topic === todays} onToday={todaysTopic} />
                        )}
                        {(!impromptuMode || topic) && (
                            <>
                                {/* the clock is a round teal dial: the ring fills as the time runs (orange near the end, red past it)
                                    and your voice moves the bars inside. It shrinks once there's a take, so the next step fits,
                                    and waits smaller on Impromptu, where the topic needs the room. */}
                                <div className="flex flex-col items-center">
                                    <Dial rays={rays} small={!!file && !active} tone={clockTone}
                                        idle={impromptuMode && !active && !file} progress={thinking ? elapsed / THINK_SECONDS : recording && take ? elapsed / take.targetSeconds : 0}>
                                        {/* a time card takes the label's place, so the dial doesn't get crowded */}
                                        {signal?.card ? <CardBadge card={signal.card} word={signal.word} /> : impromptuMode && (thinking || recording || file) && (
                                            <p className="text-sm font-medium">
                                                {thinking ? "Think" : recording ? "Time left" : "Your time"}
                                            </p>
                                        )}
                                        <p className={cn("leading-none font-bold tracking-[-0.04em] tabular-nums", file && !active ? "text-4xl" : active || !impromptuMode ? "text-5xl sm:text-7xl" : "text-4xl sm:text-5xl")} aria-hidden={impromptuMode}>
                                            {/* key: restarts the beat on each of the last three seconds */}
                                            <span key={countdown <= 3 ? countdown : "clock"} className={cn("inline-block", countdown >= 1 && countdown <= 3 && "beat")}>
                                                {impromptuMode && phase === "idle" && !file ? formatClock(length) : clock}
                                            </span>
                                        </p>
                                        {/* before recording: the bars at rest, so you know where your voice will show */}
                                        {!impromptuMode && phase === "idle" && !file && <RestingBars />}
                                        {recording && stream && <VolumeBars stream={stream} onQuiet={setQuiet}
                                            onLevel={(level) => { if (rays.current && !reducedMotion()) rays.current.style.transform = `scale(${1 + level * 0.12})`; }} />}
                                    </Dial>
                                    {status && <p className="mt-4 text-lg text-muted-foreground">{status}</p>}
                                    <p className="sr-only" aria-live="polite">{announce}</p>
                                </div>
                                {recording && quiet && (
                                    <p role="alert" className="max-w-[50ch] font-medium text-destructive">
                                        We can&apos;t hear anything. Check that your microphone is on and not muted, then record again.
                                    </p>
                                )}
                                {file && !active && (
                                    <div ref={bringIntoView} className="w-full max-w-lg scroll-mb-28 space-y-4 text-left">
                                        <FilePreview file={file} label="Your recording" />
                                        {topicFlow.nameField}
                                        {/* still changeable after speaking: it's only used when you ask for feedback */}
                                        {!impromptuMode && <SpeechSetup topic={topicFlow.topic} onChange={topicFlow.ask} onRemove={topicFlow.removeTopic}
                                            speechType={topicFlow.speechType} onSpeechType={topicFlow.setSpeechType} />}
                                        <Button onClick={() => topicFlow.getFeedback()} disabled={busy} className="h-12 w-full text-base">
                                            {busy ? "Working..." : "Get feedback"}
                                        </Button>
                                    </div>
                                )}
                                {thinking ? (
                                    <div className="flex flex-wrap justify-center gap-2">
                                        <Button onClick={() => beginRecording(take?.targetSeconds ?? null)} data-sound="none" className="h-12 px-6 text-base">
                                            <Mic /> Start speaking now
                                        </Button>
                                        <Button variant="outline" onClick={cancelThinking} className="h-12 px-6 text-base">Cancel</Button>
                                    </div>
                                ) : !recording ? (
                                    <div className="flex flex-col items-center gap-3">
                                        <div className="flex flex-wrap justify-center gap-2">
                                            {/* with a take waiting, "Get feedback" is the main button and this one steps back */}
                                            <Button variant={file ? "outline" : "default"} onClick={start} disabled={busy} data-sound="start"
                                                className={file ? "h-11" : "h-14 px-8 text-lg"}>
                                                <Mic /> {file ? "Record again" : impromptuMode && thinkFirst ? "Start: 30 seconds to think" : "Start recording"}
                                            </Button>
                                            {/* nothing has left the device yet, so deleting just forgets the take */}
                                            {file && (
                                                <Button variant="ghost" onClick={() => { setMessage(""); clearTake(); }} disabled={busy} className="h-11">
                                                    <Trash2 /> Delete this recording
                                                </Button>
                                            )}
                                        </div>
                                        <MicPermissionNote state={micPermission} />
                                        <RunsLow usage={usage} />
                                        <QaAsk />
                                        <LiveFillerOn live={live} />
                                        {impromptuMode && !file && (
                                            <LengthStepper length={length} onLength={(l) => { setLength(l); setSetting("speech_length", String(l)); clearTake(); }} />
                                        )}
                                        <PracticeOptions usage={usage} disabled={busy}
                                            on={<>{impromptuMode && timeSignals && <span>Time signals on </span>}{!file && space.enabled && <span className="pointer-coarse:hidden"><Kbd>Space</Kbd> also starts recording</span>}</>}>
                                            {(leaveTo) => (
                                                <>
                                                    {impromptuMode ? (
                                                        <>
                                                            <SwitchToggle on={thinkFirst} onChange={(on) => setSetting("think_first", on ? "on" : "off")} label="30 seconds to think first" className="w-full text-left text-base" />
                                                            <div className="flex items-center gap-2">
                                                                <SwitchToggle on={timeSignals} onChange={(on) => setSetting("time_signals", on ? "on" : "off")} label="Time signals" className="text-left text-base" />
                                                                <HelpTip topic="signals" />
                                                            </div>
                                                        </>
                                                    ) : (
                                                        <ScriptBar script={scriptFlow.script} onEdit={leaveTo(scriptFlow.edit)} onRemove={scriptFlow.remove} fromMemory={fromMemoryNow} />
                                                    )}
                                                    <LiveFillerToggle live={live} locked={busy} />
                                                    <SwitchToggle on={space.enabled} onChange={(on) => setSetting("space_shortcut", on ? "on" : "off")} label="Space bar starts and stops recording" className="w-full text-left text-base pointer-coarse:hidden" />
                                                    <div className="flex items-center justify-between gap-4">
                                                        <div>
                                                            <p className="font-medium">Microphone</p>
                                                            <p className="text-sm text-muted-foreground">Test it before you start. Nothing is saved.</p>
                                                        </div>
                                                        <Button variant="outline" onClick={leaveTo(() => setMicOpen(true))} className="h-11 shrink-0 px-4">Test</Button>
                                                    </div>
                                                    {impromptuMode && (
                                                        <div className="flex items-center justify-between gap-4">
                                                            <p className="font-medium">How impromptu works</p>
                                                            <Button variant="outline" onClick={leaveTo(intro.show)} className="h-11 shrink-0 px-4">Show me</Button>
                                                        </div>
                                                    )}
                                                </>
                                            )}
                                        </PracticeOptions>
                                    </div>
                                ) : (
                                    <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
                                        <Button variant="destructive" onClick={stopRecording} data-sound="none" className="h-14 px-8 text-lg">
                                            <Square /> Stop recording
                                        </Button>
                                        {space.enabled && <p className="text-sm text-muted-foreground pointer-coarse:hidden">or press <Kbd>Space</Kbd></p>}
                                    </div>
                                )}
                                {/* a script you're reading from stays within reach while you speak (never one you're saying from memory) */}
                                {!impromptuMode && scriptFlow.script && !fromMemoryNow && (!file || active) && <ScriptReader script={scriptFlow.script} />}
                                {!impromptuMode && fromMemoryNow && !file && <p className="text-sm text-muted-foreground">Saying your script from memory</p>}
                                {(recording || (file && !active)) && <LiveFillerCounter live={live} recording={recording} />}
                            </>
                        )}
                        {message && !working && <AuthMessage kind="error">{message}</AuthMessage>}
                    </div>
            )}
        </main>
    );
}

// after a take, the next step (listen, name it, get feedback) comes on screen by itself.
// Defined out here so it runs once when that part appears, not on every render.
const bringIntoView = (el: HTMLDivElement | null) => el?.scrollIntoView({
    block: "nearest",
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
});

type DialTone = "calm" | "soon" | "over";
const RING: Record<DialTone, string> = { calm: "stroke-teal-mark", soon: "stroke-highlight", over: "stroke-foreground" };

function Dial({rays, tone, progress, small, idle, children}: {rays: React.Ref<SVGSVGElement>; tone: DialTone; progress: number; small: boolean; idle: boolean; children: React.ReactNode}) {
    return (
        <div className={cn("on-teal press relative flex flex-col items-center justify-center gap-2 rounded-full transition-colors duration-200", tone === "over" ? "bg-destructive text-white" : "bg-teal", small ? "size-36" : idle ? "my-4 size-36 sm:my-8 sm:size-44" : "my-6 size-44 sm:my-10 sm:size-64")}>
            {!small && <VoiceRays ref={rays} className={tone === "over" ? "stroke-destructive/50" : ""} />}
            <svg viewBox="0 0 100 100" aria-hidden="true" className="absolute inset-0 -rotate-90 fill-none" strokeWidth={3} strokeLinecap="round">
                <circle cx="50" cy="50" r="46" className="stroke-foreground/15" />
                {progress > 0 && <circle cx="50" cy="50" r="46" pathLength={1} strokeDasharray={`${Math.min(1, progress)} 2`} className={RING[tone]} />}
            </svg>
            {children}
        </div>
    );
}

function Kbd({children}: {children: React.ReactNode}) {
    return <kbd className="rounded-md bg-accent px-1.5 py-0.5 font-sans text-xs font-medium text-foreground">{children}</kbd>;
}

const STEP_CLASS = "flex size-10 items-center justify-center rounded-full text-foreground transition-colors hover:bg-background outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-40 disabled:hover:bg-transparent";

// The coach asks you the topic; "New topic" swaps it for another
const noSubscribe = () => () => {};
const wantsDailyFromUrl = () => new URLSearchParams(window.location.search).has("daily");

function ImpromptuTopic({topic, drawn, onNewTopic, locked, day, isToday, onToday}: {
    topic: string;
    drawn: boolean; // picked here (spins in), not brought back by a redo
    onNewTopic: () => void;
    locked: boolean;
    day: number | null; // today's Topic of the day number (null until the browser knows the date)
    isToday: boolean; // the topic on screen is today's
    onToday: () => void;
}) {
    if (!topic) {
        return (
            <div>
                <p className="mx-auto max-w-[45ch] text-lg text-muted-foreground">You&apos;ll get a random question to speak about, the way impromptu rounds work in speech and debate.</p>
                <Button onClick={onNewTopic} className="mt-4 h-12 px-6 text-base">
                    <Shuffle /> Give me a topic
                </Button>
            </div>
        );
    }
    return (
        <div className="bubble from-coach mx-auto w-full max-w-2xl bg-accent px-6 py-4 text-left sm:px-9 sm:py-6">
            <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-3">
                <p className="text-sm text-muted-foreground">{isToday && day ? <>Today&apos;s topic · #{day}</> : "Your topic"}</p>
                {!locked && (
                    <div className="-mr-3 flex flex-wrap">
                        {day && !isToday && <Button variant="ghost" onClick={onToday} data-sound="none" className="h-11"><CalendarDays /> Today&apos;s topic</Button>}
                        <Button variant="ghost" onClick={onNewTopic} data-sound="none" className="h-11"><Shuffle /> New topic</Button>
                    </div>
                )}
            </div>
            <TopicReel topic={topic} spinFirst={drawn} className="text-xl leading-[1.25] font-semibold sm:text-3xl" />
            {isToday && <p className="mt-2 text-sm text-muted-foreground">Everyone has this one today. Your first take goes on your score grid; more takes are practice.</p>}
        </div>
    );
}

// Impromptu's own length, 0:30 to 5:00 in 15-second steps (the clock shows it too)
function LengthStepper({length, onLength}: {
    length: SpeechLength;
    onLength: (l: SpeechLength) => void;
}) {
    return (
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
                <p id="speech-length" className="font-medium">Speech length</p>
                <div role="group" aria-labelledby="speech-length" className="inline-flex items-center rounded-full bg-accent p-1">
                    <button type="button" onClick={() => onLength(length - LENGTH_STEP)} disabled={length <= MIN_LENGTH}
                        data-sound="tick" data-pitch={length / MAX_LENGTH} aria-label="15 seconds shorter" className={STEP_CLASS}><Minus className="size-4" /></button>
                    <span className="min-w-12 text-center text-sm font-medium tabular-nums" aria-live="polite">{formatClock(length)}</span>
                    <button type="button" onClick={() => onLength(length + LENGTH_STEP)} disabled={length >= MAX_LENGTH}
                        data-sound="tick" data-pitch={length / MAX_LENGTH} aria-label="15 seconds longer" className={STEP_CLASS}><Plus className="size-4" /></button>
                </div>
            </div>
    );
}
