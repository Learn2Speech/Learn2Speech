import type {SupabaseClient} from "@supabase/supabase-js";
import validateAudio from "@/lib/validate-audio";
import buildAudioPath from "@/lib/build-audio-path";
import type {ImpromptuInfo} from "@/lib/impromptu/topics";
import type {PreparedVideo} from "@/lib/video/prepare-video";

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

// The optional extras sent with "Get feedback": a typed topic (lib/topic), a pasted script (lib/script),
// and the earlier recording this take redoes (lib/redo). Impromptu runs send none of the first two.
// frames: video only, the still frames the speaker allowed for Claude (lib/video/prepare-video.ts).
export type AnalyzeExtras = {topic?: string | null; script?: string | null; redoOf?: string | null; frames?: PreparedVideo["frames"]};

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
                ...(extras.script ? {script: extras.script} : {}),
                ...(extras.redoOf ? {redoOf: extras.redoOf} : {}),
                ...(extras.frames?.length ? {frames: extras.frames} : {}),
            }),
        });
    } catch {
        // The request never got an answer (no wifi, server down)
        throw new Error("Could not reach the server. Please try again.");
    }
    if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        if (response.status === 422 && result.code === "topic_rejected") {
            throw new TopicRejectedError(result.error ?? "We can't evaluate that topic.", id);
        }
        throw new Error(result.error ?? "Analysis failed. Please try again.");
    }
}

// Shared by the Upload page and the Record page: checks the file, saves it to private storage,
// adds its row, then asks the server to analyze it. Returns the new recording's id, or throws
// an Error whose message is safe to show to the user.
// An impromptu run (Record page) also saves its topic and target length (columns from migration 0008).
// The extras (typed topic, script, redo) aren't saved on the row; they go to the analyze route, which checks them.
// A video (lib/video) is sent as its sound (the WAV in `file`, through the same steps as audio) plus the shrunk
// video and its body tracking, through the server's video routes. See sendVideo below.
export default async function uploadRecording(supabase: SupabaseClient, file: File, onAnalyzing?: () => void, impromptu?: ImpromptuInfo | null, extras: AnalyzeExtras = {}, video?: PreparedVideo, name?: string): Promise<string> {
    const problem = validateAudio(file);
    if (problem) throw new Error(problem);
    const {data} = await supabase.auth.getUser();
    if (!data.user) throw new Error("Please log in before attempting an upload!");
    const address = buildAudioPath(data.user.id, file.name);
    const {error: uploadError} = await supabase.storage.from("recordings").upload(address, file);
    if (uploadError) {
        console.error("Upload failed", uploadError.message);
        throw new Error("Upload failed. Please try again.");
    }
    // .select("id").single() sends back the row we just made, because the analyze route's address needs its id
    const {data: newRecording, error: insertError} = await supabase.from("recordings").insert({
        user_id: data.user.id,
        file_path: address,
        original_name: (name?.trim() || (video ? video.name : file.name)).slice(0, 200), // the database allows 200 characters
        size_bytes: file.size,
        // only sent for impromptu runs, so normal uploads don't depend on the new columns
        ...(impromptu ? {topic: impromptu.topic, target_seconds: impromptu.targetSeconds} : {}),
    }).select("id").single();
    if (insertError) {
        await supabase.storage.from("recordings").remove([address]);
        console.error("Saving recording failed", insertError.message);
        throw new Error("Could not save your recording. Please try again.");
    }
    if (video) {
        try {
            await sendVideo(supabase, newRecording.id, video);
        } catch (err) {
            // don't leave a half-made recording behind: remove the sound and the row (the server removes its files)
            await supabase.storage.from("recordings").remove([address]);
            await supabase.from("recordings").delete().eq("id", newRecording.id);
            throw err;
        }
    }
    onAnalyzing?.();
    const frames = video?.frames;
    try {
        await analyzeRecording(newRecording.id, impromptu ? {redoOf: extras.redoOf, frames} : {...extras, frames});
    } catch (err) {
        if (err instanceof TopicRejectedError) throw err;
        throw new AnalyzeFailedError(err instanceof Error ? err.message : "Analysis failed. Please try again.", newRecording.id);
    }
    return newRecording.id;
}

// The video's two steps: ask the server for a one-time upload link (it runs its checks first), upload the
// shrunk MP4 with it, then send the body tracking so the server can check what arrived.
async function sendVideo(supabase: SupabaseClient, id: string, video: PreparedVideo) {
    const post = async (step: "start" | "finish", body: unknown) => {
        let response: Response;
        try {
            response = await fetch(`/api/recordings/${id}/video/${step}`, {
                method: "POST", headers: {"content-type": "application/json"}, body: JSON.stringify(body),
            });
        } catch {
            throw new Error("Could not reach the server. Please try again.");
        }
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error ?? "Video upload failed. Please try again.");
        return result as {path?: string; token?: string};
    };
    const link = await post("start", {sizeBytes: video.video.size, durationMs: video.durationMs, mime: "video/mp4"});
    if (!link.path || !link.token) throw new Error("Video upload failed. Please try again.");
    const {error} = await supabase.storage.from("videos").uploadToSignedUrl(link.path, link.token, video.video, {contentType: "video/mp4"});
    if (error) {
        console.error("Video upload failed", error.message);
        throw new Error("Video upload failed. Please try again.");
    }
    await post("finish", {pose: video.pose});
}
