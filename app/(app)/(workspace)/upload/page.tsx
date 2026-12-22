"use client";
// Upload an audio file and get feedback. A popup asks for the speech's topic when the page opens (or
// "Go topic-free"); a topic tunes the pace target and adds tips for that topic (components/topic).
// An optional pasted script is compared with what was said (components/script). The shared "Get feedback"
// step that sends it all lives in components/practice.
import VoiceRays from "@/components/voice-rays";
import {useEffect, useState} from "react";
import formatSize from "@/lib/format-size";
import Link from "next/link";
import {FileAudio, LockKeyhole, Trash2, Upload as UploadIcon} from "lucide-react";
import {AuthMessage} from "@/components/auth/auth-card";
import Waiting from "@/components/upload/waiting";
import PageHeader from "@/components/page-header";
import PracticeSwitch from "@/components/practice-switch";
import TopicBar from "@/components/topic/topic-bar";
import ScriptBar from "@/components/script/script-bar";
import {useScript} from "@/components/script/use-script";
import {useGetFeedback} from "@/components/practice/use-get-feedback";
import {LimitReached, RunsBar, useUsage} from "@/components/usage/runs-left";
import {playSound} from "@/components/ui-sounds";
import {Button} from "@/components/ui/button";

export default function UploadPage() {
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
    const usage = useUsage(); // runs left today (components/usage)
    // the topic, its popups, and the upload + analyze step (opens the results page when it's done)
    const scriptFlow = useScript();
    const topicFlow = useGetFeedback({file, script: scriptFlow.script, askOnStart: true, setBusy, setMessage});

    function choose(chosen: File | null) {
        setMessage("");
        setChosen(chosen);
        if (chosen) playSound("drop");
    }

    function handleUpload(event: React.FormEvent) {
        event.preventDefault();
        topicFlow.getFeedback();
    }

    // still working shows the waiting screen; anything else is an error (red)
    const working = message.startsWith("Analyzing");

    return (
        <main className="w-full flex-1 py-6 sm:py-10">
            {topicFlow.dialogs}
            {scriptFlow.dialog}
            <PracticeSwitch current="/upload" />
            <PageHeader title="Upload a practice run"
                description="Choose a recording of yourself speaking. Shorter clips give faster feedback." />

            {/* While it's saving and analyzing, the form is swapped for the waiting screen */}
            {busy && file ? (
                <Waiting stage={working ? 1 : 0} fileName={file.name} progress={topicFlow.progress} />
            ) : (
                // the file picker fills the middle; settings and help sit in a column beside it
                <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_17rem] xl:gap-8">
                <form onSubmit={handleUpload} className="min-w-0 space-y-5">
                    {usage?.blocked && <LimitReached usage={usage} />}
                    {/* the whole dashed box is the label, so clicking anywhere in it opens the file picker */}
                    <label htmlFor="audio"
                        className={`${file ? "min-h-48" : "min-h-64 sm:min-h-96"} flex cursor-pointer py-8 flex-col items-center justify-center bubble from-you gap-5 bg-accent px-6 text-center transition-colors duration-150 hover:bg-[color-mix(in_oklab,var(--accent),var(--foreground)_5%)] has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50`}>
                        <span className="relative m-4 flex size-20 items-center justify-center rounded-full bg-teal text-teal-foreground dark:bg-teal-mark dark:text-background">
                            <VoiceRays />
                            {file ? <FileAudio className="size-9" /> : <UploadIcon className="size-9" />}
                        </span>
                        {file ? (
                            <span>
                                <span className="block text-2xl font-semibold break-all">{file.name}</span>
                                <span className="mt-1 block text-muted-foreground">{formatSize(file.size)} · choose a different file</span>
                            </span>
                        ) : (
                            <span>
                                <span className="block text-2xl font-semibold">Choose an audio file</span>
                                <span className="mt-1 block text-muted-foreground">
                                    MP3, WAV or M4A, up to 50 MB. The first 10 minutes are analyzed
                                </span>
                            </span>
                        )}
                        {/* accept only filters the file picker; real checks happen in validateAudio */}
                        {/* sr-only hides the plain browser input but keeps it usable for keyboards and screen readers.
                            It sits inside the label so the box's has-[:focus-visible] ring shows when it has keyboard focus */}
                        <input id="audio" type="file" accept="audio/*"
                            onChange={(e) => choose(e.target.files?.[0] ?? null)}
                            // emptied on every click, so a removed file can be chosen again
                            onClick={(e) => { e.currentTarget.value = ""; }}
                            className="sr-only" />
                    </label>
                    {file && (
                        <div className="space-y-2">
                            <p className="text-sm text-muted-foreground">Listen first to check it&apos;s the right one.</p>
                            <audio controls src={previewUrl} aria-label={`Preview of ${file.name}`} className="w-full" />
                            <Button type="button" variant="ghost" onClick={() => choose(null)} className="h-11">
                                <Trash2 /> Remove this file
                            </Button>
                        </div>
                    )}
                    {file && topicFlow.nameField}
                    {message && !working && <AuthMessage kind="error">{message}</AuthMessage>}
                    <Button type="submit" disabled={!file} size="lg" className="h-12 w-full text-base">
                        Upload and analyze
                    </Button>
                </form>
                <section aria-label="Settings" className="flex flex-col divide-y [&>*]:py-4 [&>*:first-child]:pt-0">
                    {usage !== null && !usage?.blocked && <RunsBar usage={usage} />}
                    <TopicBar topic={topicFlow.topic} onChange={topicFlow.ask} onRemove={topicFlow.removeTopic} />
                    <ScriptBar script={scriptFlow.script} onEdit={scriptFlow.edit} onRemove={scriptFlow.remove} />
                    <div className="space-y-2 text-sm text-muted-foreground">
                        <p className="flex items-center gap-2"><LockKeyhole className="size-4 shrink-0" /> Only you can see your recordings.</p>
                        <p>Not sure what you&apos;ll get? <Link href="/demo" className="font-medium text-foreground underline underline-offset-4">Try the tutorial</Link></p>
                    </div>
                </section>
                </div>
            )}
        </main>
    );
}
