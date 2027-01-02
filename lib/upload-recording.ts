import type {SupabaseClient} from "@supabase/supabase-js";
import validateAudio from "@/lib/validate-audio";
import buildAudioPath from "@/lib/build-audio-path";
import {uploadResumable} from "@/lib/resumable-upload";
import {OFFLINE} from "@/lib/form-checks";
import type {ImpromptuInfo} from "@/lib/impromptu/topics";
import type {SpeechType} from "@/lib/topic/speech-types";

// Thrown when the server can't evaluate the typed topic (keysmash, gibberish...). The recording is already
// uploaded and still waiting, so the page can call analyzeRecording again with recordingId instead of re-uploading.
export class TopicRejectedError extends Error {
    constructor(message: string, readonly recordingId: string) {
        super(message);
        this.name = "TopicRejectedError";
    }
}

// Thrown when the recording was saved but its analysis didn't run or failed (daily limit, no connection...).
// The page keeps recordingId, so pressing Get feedback again re-analyzes it instead of uploading a second copy.
export class AnalyzeFailedError extends Error {
    constructor(message: string, readonly recordingId: string) {
        super(message);
        this.name = "AnalyzeFailedError";
    }
}

// The optional extras sent with "Get feedback": a typed topic and a picked kind of speech (lib/topic), a pasted script (lib/script),
// and the earlier recording this take redoes (lib/redo). Impromptu runs send none of the first two.
export type AnalyzeExtras = {topic?: string | null; speechType?: SpeechType | null; script?: string | null; redoOf?: string | null};

// Asks the server to analyze a recording that is already saved.
// Throws TopicRejectedError if the topic can't be evaluated, or an Error whose message is safe to show.
export async function analyzeRecording(id: string, extras: AnalyzeExtras = {}): Promise<void> {
    let response: Response;
    try {
        response = await fetch(`/api/recordings/${id}/analyze`, {
            method: "POST",
            headers: {"content-type": "application/json"},
            body: JSON.stringify({
                ...(extras.topic ? {topic: extras.topic} : {}),
                ...(extras.speechType ? {speechType: extras.speechType} : {}),
                ...(extras.script ? {script: extras.script} : {}),
                ...(extras.redoOf ? {redoOf: extras.redoOf} : {}),
            }),
        });
    } catch {
        // The request never got an answer (no wifi, server down)
        throw new Error(OFFLINE);
    }
    if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        if (response.status === 422 && result.code === "topic_rejected") {
            throw new TopicRejectedError(result.error ?? "We can't evaluate that topic.", id);
        }
        throw new Error(result.error ?? "Analysis failed. Please try again.");
    }
}

// Shared by the Upload page and the Record page: checks the file, saves it to private storage (resumably:
// lib/resumable-upload.ts, which reports progress through onProgress),
// adds its row, then asks the server to analyze it. Returns the new recording's id, or throws
// an Error whose message is safe to show to the user.
// An impromptu run (Record page) also saves its topic and target length (columns from migration 0008).
// The extras (typed topic, script, redo) aren't saved on the row; they go to the analyze route, which checks them.
export default async function uploadRecording(supabase: SupabaseClient, file: File, onAnalyzing?: () => void, impromptu?: ImpromptuInfo | null, extras: AnalyzeExtras = {}, name?: string, onProgress?: (fraction: number) => void): Promise<string> {
    const problem = validateAudio(file);
    if (problem) throw new Error(problem);
    const {data, error: userError} = await supabase.auth.getUser();
    if (userError?.name === "AuthRetryableFetchError") throw new Error(OFFLINE);
    if (!data.user) throw new Error("Please log in before attempting an upload!");
    // may come back with an earlier attempt's address, when it continued that unfinished upload
    const address = await uploadResumable(supabase, file, buildAudioPath(data.user.id, file.name), data.user.id, onProgress);
    // .select("id").single() sends back the row we just made, because the analyze route's address needs its id
    const {data: newRecording, error: insertError} = await supabase.from("recordings").insert({
        user_id: data.user.id,
        file_path: address,
        original_name: (name?.trim() || file.name).slice(0, 200), // the database allows 200 characters
        size_bytes: file.size,
        // only sent for impromptu runs, so normal uploads don't depend on the new columns
        ...(impromptu ? {topic: impromptu.topic, target_seconds: impromptu.targetSeconds} : {}),
    }).select("id").single();
    if (insertError) {
        await supabase.storage.from("recordings").remove([address]);
        console.error("Saving recording failed", insertError.message);
        throw new Error("Could not save your recording. Please try again.");
    }
    onAnalyzing?.();
    try {
        await analyzeRecording(newRecording.id, impromptu ? {redoOf: extras.redoOf} : extras);
    } catch (err) {
        if (err instanceof TopicRejectedError) throw err;
        throw new AnalyzeFailedError(err instanceof Error ? err.message : "Analysis failed. Please try again.", newRecording.id);
    }
    return newRecording.id;
}
