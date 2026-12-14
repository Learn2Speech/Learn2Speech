"use client";
// The "Get feedback" step, shared by the Record and Upload pages. It holds the typed topic and its two popups
// (components/topic), and sends the recording with all its extras: topic, script (components/script) and
// the earlier take it redoes (components/redo).
//
// Get feedback:
//   1. free keysmash check on the topic in the browser (lib/topic/check-topic.ts). Fails -> "can't evaluate" popup, nothing uploaded.
//   2. upload + analyze. The server runs the free check again, then a short Claude check, before any transcription.
//      Rejected -> the same popup. The recording is saved and still waiting, so the next try reuses it.
//   3. "Go topic-free" removes the topic and tries again straight away; "Change topic" asks for a new one first.
// Every recording needs a name first (nameField). Before an audio upload we look for one of your recordings with
// the exact same file size; a match opens "Already uploaded?" so the same audio isn't analyzed twice by mistake.
import {useState} from "react";
import {Button} from "@/components/ui/button";
import {Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle} from "@/components/ui/dialog";
import {Input} from "@/components/ui/input";
import {Label} from "@/components/ui/label";
import {DIALOG_CLASS} from "@/components/topic/topic-dialog";
import {useRouter} from "next/navigation";
import TopicDialog from "@/components/topic/topic-dialog";
import TopicRejectedDialog from "@/components/topic/topic-rejected-dialog";
import {createClient} from "@/lib/supabase";
import uploadRecording, {AnalyzeFailedError, analyzeRecording, TopicRejectedError} from "@/lib/upload-recording";
import type {ImpromptuInfo} from "@/lib/impromptu/topics";
import {quickTopicProblem} from "@/lib/topic/check-topic";
import {isVideoFile, STOPPED, type VideoPrep} from "@/components/video/use-video-prep";
import type {PreparedVideo} from "@/lib/video/prepare-video";

export const ANALYZING_MESSAGE = "Analyzing...this can take a few minutes.";

export function useGetFeedback({file, impromptu, script, redoOf, redoTopic, askOnStart, holdTopicPopup, setBusy, setMessage, video}: {
    file: File | null;
    impromptu?: ImpromptuInfo | null; // impromptu runs already have a topic, so a typed topic and script are ignored
    script?: string | null; // the pasted script, if any
    redoOf?: string | null; // the earlier recording this take redoes, if any
    redoTopic?: string | null; // that take's typed topic (undefined when not redoing); used until the speaker changes it
    askOnStart: boolean; // open the topic popup as soon as the page loads
    holdTopicPopup?: boolean; // keep the topic popup shut (a redo is loading its own topic)
    setBusy: (busy: boolean) => void;
    setMessage: (message: string) => void;
    video?: VideoPrep; // video practice (components/video): a video file is prepared on the device first
}) {
    const supabase = createClient();
    const router = useRouter();
    const [ownTopic, setTopic] = useState<string | null | undefined>(undefined); // undefined = not touched yet
    const topic = ownTopic !== undefined ? ownTopic : redoTopic ?? null;
    const [answered, setDecided] = useState(false); // answered the topic popup at least once
    const decided = answered || redoTopic !== undefined; // a redo brings its own topic (or none)
    const [asking, setAsking] = useState(askOnStart);
    const [retrying, setRetrying] = useState(false); // topic popup opened from the "can't evaluate" popup
    const [rejection, setRejection] = useState<string | null>(null);
    // a recording that was uploaded but held back because of its topic; only reused for the same file
    // (a video keeps its still frames too, so the retry can send them again)
    const [held, setHeld] = useState<{file: File; id: string; frames?: PreparedVideo["frames"]} | null>(null);
    const heldId = held && held.file === file ? held.id : null;
    const [name, setName] = useState("");
    // an earlier recording with the same file size, waiting for "Upload anyway" or "Cancel"
    const [duplicate, setDuplicate] = useState<{name: string; date: string; topic: string | null} | null>(null);

    async function getFeedback(chosen: string | null = topic, uploadAnyway = false) {
        if (!file) return;
        const sendTopic = impromptu ? null : chosen;
        setMessage("");
        if (!name.trim()) {
            setMessage("Give your recording a name first.");
            document.getElementById("recording-name")?.focus();
            return;
        }
        if (sendTopic) {
            const problem = quickTopicProblem(sendTopic);
            if (problem) {
                setRejection(problem);
                return;
            }
        }
        const extras = {topic: sendTopic, script: impromptu ? null : script, redoOf};
        setBusy(true);
        let prepared: PreparedVideo | null = null;
        try {
            let id = heldId;
            if (id) {
                setMessage(ANALYZING_MESSAGE);
                await analyzeRecording(id, {...extras, frames: held?.frames});
            } else if (video && isVideoFile(file)) {
                // prepared on the device first (shrink, sound, body tracking); null = the consent popup was cancelled
                prepared = await video.prepare(file);
                if (!prepared) { setBusy(false); return; }
                id = await uploadRecording(supabase, prepared.audio, () => setMessage(ANALYZING_MESSAGE), impromptu, extras, prepared, name);
            } else {
                // shortcut: matched on file size only (the length isn't known before analysis), and skipped for video,
                // whose sound is a WAV whose size only depends on its length. "Upload anyway" covers a false match.
                if (!uploadAnyway) {
                    const {data: same} = await supabase.from("recordings").select("original_name, created_at")
                        .eq("size_bytes", file.size).eq("status", "done").order("created_at").limit(1);
                    if (same?.length) {
                        setBusy(false);
                        setDuplicate({name: same[0].original_name, date: new Date(same[0].created_at).toLocaleDateString(), topic: chosen});
                        return;
                    }
                }
                id = await uploadRecording(supabase, file, () => setMessage(ANALYZING_MESSAGE), impromptu, extras, undefined, name);
            }
            // stays "busy" (the waiting screen) while the results page opens
            router.push(`/history/${id}`);
        } catch (err) {
            setBusy(false);
            if (err instanceof Error && err.message === STOPPED) { setMessage(""); return; }
            // saved but not analyzed: keep it, so the next press analyzes this one instead of uploading again
            if (err instanceof AnalyzeFailedError) setHeld({file, id: err.recordingId, frames: prepared?.frames ?? held?.frames});
            if (err instanceof TopicRejectedError) {
                setHeld({file, id: err.recordingId, frames: prepared?.frames ?? held?.frames});
                setMessage("");
                setRejection(err.message);
                return;
            }
            setMessage(err instanceof Error ? err.message : "Something went wrong. Please try again.");
        }
    }

    function choose(next: string | null) {
        setTopic(next);
        setDecided(true);
        setAsking(false);
        if (retrying) {
            setRetrying(false);
            getFeedback(next);
        }
    }

    function ask() {
        setRetrying(false);
        setAsking(true);
    }

    function removeTopic() {
        setTopic(null);
        setDecided(true);
    }

    const dialogs = (
        <>
            <TopicDialog open={asking && !holdTopicPopup} initial={topic ?? ""} retrying={retrying} onChoose={choose}
                onDismiss={() => { setAsking(false); setRetrying(false); setDecided(true); }} />
            <TopicRejectedDialog open={rejection !== null} topic={topic} reason={rejection ?? ""}
                onTopicFree={() => { setRejection(null); removeTopic(); getFeedback(null); }}
                onChangeTopic={() => { setRejection(null); setRetrying(true); setAsking(true); }}
                onDismiss={() => setRejection(null)} />
            <Dialog open={duplicate !== null} onOpenChange={(o) => { if (!o) setDuplicate(null); }}>
                <DialogContent showCloseButton={false} className={DIALOG_CLASS}>
                    <DialogHeader>
                        <DialogTitle className="text-xl font-semibold tracking-[-0.03em]">Already uploaded?</DialogTitle>
                        <DialogDescription className="text-base">
                            This looks like the same audio as &ldquo;{duplicate?.name}&rdquo;, uploaded {duplicate?.date}. Its feedback
                            is already in History. Analyzing it again uses one of your daily analyses.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
                        <Button variant="outline" onClick={() => setDuplicate(null)} className="h-12 border-foreground/30! px-6 text-base">Cancel</Button>
                        <Button onClick={() => { const again = duplicate; setDuplicate(null); getFeedback(again?.topic ?? null, true); }} className="h-12 px-6 text-base">Upload anyway</Button>
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );

    // required: the name shown in History. Upload's form also blocks an empty name with the browser's own message.
    const nameField = (
        <div className="space-y-2">
            <Label htmlFor="recording-name" className="text-base">Name this recording</Label>
            <Input id="recording-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={200} required
                autoComplete="off" placeholder="History presentation, take 2" className="h-12 text-base" />
        </div>
    );

    return {topic, decided, ask, removeTopic, getFeedback, dialogs, nameField};
}
