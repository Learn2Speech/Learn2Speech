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
import {useEffect, useEffectEvent, useRef, useState} from "react";
import {playSound} from "@/components/ui-sounds";
import {usageChanged} from "@/components/usage/runs-left";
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
import type {SpeechType} from "@/lib/topic/speech-types";

export const ANALYZING_MESSAGE = "Analyzing...this can take a few minutes.";

export function useGetFeedback({file, impromptu, script, redoOf, redoTopic, redoType, setBusy, setMessage, onSent}: {
    file: File | null;
    impromptu?: ImpromptuInfo | null; // impromptu runs already have a topic, so a typed topic and script are ignored
    script?: string | null; // the pasted script, if any
    redoOf?: string | null; // the earlier recording this take redoes, if any
    redoTopic?: string | null; // that take's typed topic (undefined when not redoing); used until the speaker changes it
    redoType?: SpeechType | null; // and the kind of speech it was judged as, kept until the topic or the kind is changed
    setBusy: (busy: boolean) => void;
    setMessage: (message: string) => void;
    onSent: () => void; // the feedback is ready: forget this take
}) {
    const supabase = createClient();
    const router = useRouter();
    const [ownTopic, setTopic] = useState<string | null | undefined>(undefined); // undefined = not touched yet
    const topic = ownTopic !== undefined ? ownTopic : redoTopic ?? null;
    // the kind of speech picked from the menu. null = the coach works it out from the topic (undefined = not touched yet)
    const [ownType, setSpeechType] = useState<SpeechType | null | undefined>(undefined);
    const speechType = ownType !== undefined ? ownType : ownTopic === undefined ? redoType ?? null : null;
    const [asking, setAsking] = useState(false);
    const [retrying, setRetrying] = useState(false); // topic popup opened from the "can't evaluate" popup
    const [rejection, setRejection] = useState<string | null>(null);
    // a recording that was uploaded but held back because of its topic; only reused for the same file
    const [held, setHeld] = useState<{file: File; id: string} | null>(null);
    const heldId = held && held.file === file ? held.id : null;
    const [name, setName] = useState("");
    // how much of the file is uploaded, 0-100 (shown on the waiting screen); null when not uploading
    const [progress, setProgress] = useState<number | null>(null);
    // an earlier recording with the same file size, waiting for "Upload anyway" or "Cancel"
    const [duplicate, setDuplicate] = useState<{name: string; date: string; topic: string | null} | null>(null);

    // Leaving the page doesn't stop the work, and Next.js keeps the page in memory for coming back to.
    const here = useRef(true); // on this page right now
    const sent = useRef(false); // the feedback is ready
    // ready for the next take, instead of an endless waiting screen
    function startOver() {
        sent.current = false;
        setBusy(false);
        setProgress(null);
        setMessage("");
        setName("");
        setHeld(null);
        onSent();
    }
    const onLeave = useEffectEvent(startOver);
    useEffect(() => {
        here.current = true;
        return () => {
            here.current = false;
            if (sent.current) onLeave();
        };
    }, []);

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
        const extras = {topic: sendTopic, speechType: impromptu ? null : speechType, script: impromptu ? null : script, redoOf};
        setBusy(true);
        try {
            let id = heldId;
            if (id) {
                setMessage(ANALYZING_MESSAGE);
                await analyzeRecording(id, extras);
            } else {
                // shortcut: matched on file size only (the length isn't known before analysis). "Upload anyway" covers a false match.
                if (!uploadAnyway) {
                    const {data: same} = await supabase.from("recordings").select("original_name, created_at")
                        .eq("size_bytes", file.size).eq("status", "done").order("created_at").limit(1);
                    if (same?.length) {
                        setBusy(false);
                        setDuplicate({name: same[0].original_name, date: new Date(same[0].created_at).toLocaleDateString(), topic: chosen});
                        return;
                    }
                }
                setProgress(0);
                id = await uploadRecording(supabase, file, () => setMessage(ANALYZING_MESSAGE), impromptu, extras, name,
                    (fraction) => setProgress(Math.floor(fraction * 100)));
            }
            playSound("done"); // people look away during the wait
            sent.current = true;
            // stays "busy" (the waiting screen) while the results page opens. Someone who went elsewhere isn't pulled
            // away from it: the results are in History.
            if (here.current) router.push(`/history/${id}`);
            else startOver();
        } catch (err) {
            setBusy(false);
            setProgress(null);
            usageChanged(); // a refused run may mean the limit was just reached
            // saved but not analyzed: keep it, so the next press analyzes this one instead of uploading again
            if (err instanceof AnalyzeFailedError) setHeld({file, id: err.recordingId});
            if (err instanceof TopicRejectedError) {
                setHeld({file, id: err.recordingId});
                setMessage("");
                setRejection(err.message);
                return;
            }
            setMessage(err instanceof Error ? err.message : "Something went wrong. Please try again.");
        }
    }

    function choose(next: string | null) {
        setTopic(next);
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
    }

    const dialogs = (
        <>
            <TopicDialog open={asking} initial={topic ?? ""} retrying={retrying} onChoose={choose}
                onDismiss={() => { setAsking(false); setRetrying(false); }} />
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
                            is already in History. If it&apos;s the exact same file, uploading it again gives the same results and doesn&apos;t use one of your daily analyses.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
                        <Button variant="outline" onClick={() => setDuplicate(null)} className="h-12 px-6 text-base">Cancel</Button>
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
            <Input id="recording-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={200} required dir="auto"
                autoComplete="off" placeholder="History presentation, take 2" className="h-12 text-base" />
        </div>
    );

    return {topic, ask, removeTopic, speechType, setSpeechType, getFeedback, dialogs, nameField, progress};
}
