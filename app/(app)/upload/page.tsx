"use client";
// Upload an audio file and get feedback. A popup asks for the speech's topic when the page opens (or
// "Go topic-free"); a topic tunes the pace target and adds tips for that topic (components/topic).
// An optional pasted script is compared with what was said (components/script). The shared "Get feedback"
// step that sends it all lives in components/practice.
// Audio | Video: a video is prepared on the device first (components/video), then sent the same way, and its
// results add body language with an interactive outline player.
import {useEffect, useState} from "react";
import formatSize from "@/lib/format-size";
import Link from "next/link";
import {FileAudio, FileVideo, LockKeyhole, Trash2, Upload as UploadIcon} from "lucide-react";
import {AuthMessage} from "@/components/auth/auth-card";
import Waiting from "@/components/upload/waiting";
import PracticeSwitch from "@/components/practice-switch";
import TopicBar from "@/components/topic/topic-bar";
import ScriptBar from "@/components/script/script-bar";
import {useScript} from "@/components/script/use-script";
import {useGetFeedback} from "@/components/practice/use-get-feedback";
import {Button} from "@/components/ui/button";
import FramesBar from "@/components/video/frames-bar";
import VideoPrepScreen from "@/components/video/video-prep-screen";
import {useVideoPrep} from "@/components/video/use-video-prep";
import {cn} from "@/lib/utils";

const VIDEO_TYPES = ["video/mp4", "video/quicktime", "video/webm"];

export default function UploadPage() {
    const [kind, setKind] = useState<"audio" | "video">("audio");
    const [file, setFile] = useState<File | null>(null);
    const [message, setMessage] = useState("");
    // a link to the chosen file inside this browser, so it can be played before anything is uploaded
    const [previewUrl, setPreviewUrl] = useState("");
    useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);
    function setChosen(next: File | null) {
        setFile(next);
        setPreviewUrl(next ? URL.createObjectURL(next) : "");
    }
    const [busy, setBusy] = useState(false)
    // video: consent popup, still-frames setting, and preparing it on the device (components/video)
    const video = useVideoPrep();
    // the topic, its popups, and the upload + analyze step (opens the results page when it's done)
    const scriptFlow = useScript();
    const topicFlow = useGetFeedback({file, script: scriptFlow.script, askOnStart: true, setBusy, setMessage, video});

    function switchKind(next: "audio" | "video") {
        if (next === kind) return;
        setKind(next);
        setChosen(null);
        setMessage("");
    }

    function choose(chosen: File | null) {
        setMessage("");
        // the picker's filter is only a hint, so check the type here too (the server checks again)
        if (chosen && kind === "video" && !VIDEO_TYPES.includes(chosen.type)) {
            setChosen(null);
            setMessage("Choose an MP4, MOV or WebM video.");
            return;
        }
        setChosen(chosen);
    }

    function handleUpload(event: React.FormEvent) {
        event.preventDefault();
        topicFlow.getFeedback();
    }

    // still working shows the waiting screen; anything else is an error (red)
    const working = message.startsWith("Analyzing");

    return (
        <main className="mx-auto grid w-full max-w-7xl gap-10 px-6 py-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
            {topicFlow.dialogs}
            {scriptFlow.dialog}
            {video.dialog}
            <div>
                <PracticeSwitch current="/upload" />
                <h1 className="text-4xl leading-[1.02] font-semibold sm:text-5xl">Upload a practice run</h1>
                <p className="mt-4 max-w-[40ch] text-lg text-muted-foreground">
                    {kind === "video"
                        ? "Choose a video of yourself speaking. You also get body language feedback."
                        : "Choose a recording of yourself speaking. Shorter clips give faster feedback."}
                </p>
                <p className="mt-6 flex items-center gap-2 text-sm text-muted-foreground">
                    <LockKeyhole className="size-4" /> Only you can see your recordings.
                </p>
                <p className="mt-2 text-sm text-muted-foreground">
                    Not sure what you&apos;ll get? <Link href="/demo" className="font-medium text-foreground underline underline-offset-4">Try the tutorial</Link>
                </p>
            </div>

            {/* While it's saving and analyzing, the form is swapped for the waiting screen (a video is prepared first) */}
            {video.progress && file ? (
                <VideoPrepScreen progress={video.progress} fileName={file.name} onStop={video.cancel} />
            ) : busy && file ? (
                <Waiting stage={working ? 1 : 0} fileName={file.name} />
            ) : (
                <form onSubmit={handleUpload} className="space-y-5">
                    {/* Audio | Video: same segmented look as the practice switch */}
                    <div role="group" aria-label="What are you uploading?" className="inline-flex rounded-lg border bg-secondary p-1">
                        {(["audio", "video"] as const).map((k) => (
                            <button key={k} type="button" aria-pressed={kind === k} onClick={() => switchKind(k)}
                                className={cn("flex h-10 items-center gap-2 rounded-md px-4 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                                    kind === k ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}>
                                {k === "audio" ? <FileAudio className="size-4" /> : <FileVideo className="size-4" />}
                                {k === "audio" ? "Audio" : "Video"}
                            </button>
                        ))}
                    </div>
                    <TopicBar topic={topicFlow.topic} onChange={topicFlow.ask} onRemove={topicFlow.removeTopic} className="border-b pb-4" />
                    <ScriptBar script={scriptFlow.script} onEdit={scriptFlow.edit} onRemove={scriptFlow.remove} className="border-b pb-4" />
                    {kind === "video" && <FramesBar on={video.framesOn} onChange={video.setFramesOn} className="border-b pb-4" />}
                    {/* the whole dashed box is the label, so clicking anywhere in it opens the file picker */}
                    <label htmlFor="audio"
                        className="flex min-h-56 cursor-pointer flex-col items-start justify-center gap-3 rounded-lg border-2 border-dashed border-input px-6 py-12 transition-colors duration-150 hover:border-brand hover:bg-muted has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50">
                        {file ? (kind === "video" ? <FileVideo className="size-8 text-brand" /> : <FileAudio className="size-8 text-brand" />) : <UploadIcon className="size-8 text-muted-foreground" />}
                        {file ? (
                            <span>
                                <span className="block text-2xl font-semibold break-all">{file.name}</span>
                                <span className="mt-1 block text-muted-foreground">{formatSize(file.size)} · choose a different file</span>
                            </span>
                        ) : (
                            <span>
                                <span className="block text-2xl font-semibold">{kind === "video" ? "Choose a video" : "Choose an audio file"}</span>
                                <span className="mt-1 block text-muted-foreground">
                                    {kind === "video" ? "MP4, MOV or WebM, up to 5 minutes. Film from head to knees if you can." : "MP3, WAV or M4A, up to 50 MB. The first 10 minutes are analyzed"}
                                </span>
                            </span>
                        )}
                    </label>
                    {/* accept only filters the file picker; real checks happen in validateAudio */}
                    {/* sr-only hides the plain browser input but keeps it usable for keyboards and screen readers */}
                    {/* key: switching Audio | Video gives a fresh, empty picker */}
                    <input key={kind} id="audio" type="file" accept={kind === "video" ? VIDEO_TYPES.join(",") : "audio/*"}
                        onChange={(e) => choose(e.target.files?.[0] ?? null)}
                        // emptied on every click, so a removed file can be chosen again
                        onClick={(e) => { e.currentTarget.value = ""; }}
                        className="sr-only" />
                    {file && (
                        <div className="space-y-2">
                            <p className="text-sm text-muted-foreground">{kind === "video" ? "Play it first to check it&apos;s the right one." : "Listen first to check it&apos;s the right one."}</p>
                            {kind === "video"
                                ? <video controls src={previewUrl} aria-label={`Preview of ${file.name}`} className="max-h-72 w-full rounded-lg bg-black" />
                                : <audio controls src={previewUrl} aria-label={`Preview of ${file.name}`} className="w-full" />}
                            <Button type="button" variant="ghost" onClick={() => choose(null)} className="h-11">
                                <Trash2 /> Remove this file
                            </Button>
                        </div>
                    )}
                    {message && !working && <AuthMessage kind="error">{message}</AuthMessage>}
                    <Button type="submit" disabled={!file} size="lg" className="h-12 w-full text-base">
                        {kind === "video" ? "Analyze my video" : "Upload and analyze"}
                    </Button>
                </form>
            )}
        </main>
    );
}
