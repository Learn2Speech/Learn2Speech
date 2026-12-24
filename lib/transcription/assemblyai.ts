import {UserFacingError} from "@/lib/user-error";
import {outOfCredit, PAUSED_MESSAGE} from "@/lib/usage/usage-report";
import type { Transcript } from "@/lib/transcription/types";
import { MAX_AUDIO_MS } from "@/lib/limits";
// transcribeAudio(audioURL) returns a Transcript
// 1. Get the API key from .env.local 
//if it is missing, give me the error and i will readd it
// 2. Submit: send a post request to /v2/transcript with the { audio_url: audioURL } ; save the job id from the reply
// 3. Poll: every 5 seconds, send a check in request to /v2/transcript/{id}, give up after 2.5 minutes
//    - if status is completed → stop and go to step 4
//    - if status is error → stop and throw an error
//    - otherwise → wait and check again
// 4. Convert: build our Transcript from their reply
//    - text ← reply's text
//    - words ← the reply's words (each word has text, start, end, confidence)
//    - durationMs ← reply's audio_duration * 1000 (careful with units!)
// 5. Return the Transcript
// SUMMARY: sends an audio link to AssemblyAI and waits for the finished transcript.
// Transcription isn't instant, so it works in two phases: submit a job (get an id back),
// then ask for the result every 5 seconds until it is done, fails, or 2.5 minutes pass.
// Plain fetch is used instead of an SDK, and only on the server so the key stays secret.
export async function transcribeAudio(audioURL: string): Promise<Transcript> {
  const assemblyKey = process.env.ASSEMBLYAI_API_KEY;
  if (!assemblyKey){
    console.error("ASSEMBLYAI_API_KEY is missing. Add it to .env.local");
    throw new UserFacingError("Transcription isn't available right now. Please try again later.");
  }
  const response = await fetch("https://api.assemblyai.com/v2/transcript", {
    method: "POST",
    headers: {
      authorization: assemblyKey,
      "content-type": "application/json",
    },
    // disfluencies: true keeps "um" and "uh" in the transcript. By default AssemblyAI deletes them,
    // which would make our filler-word counting impossible.
    // Always English: without this, heavily accented English was guessed as another language (e.g. Tamil)
    body: JSON.stringify({audio_url: audioURL, disfluencies: true, language_code: "en", language_detection: false, audio_end_at: MAX_AUDIO_MS}),
  });
  if (!response.ok){
    const reason = await response.text().catch(() => "");
    if (outOfCredit(response.status, reason)) {
      console.error(`OUT OF CREDIT: AssemblyAI refused a transcription (${response.status}). Check the AssemblyAI balance.`);
      throw new UserFacingError(PAUSED_MESSAGE);
    }
    console.error(`Submitting transcription failed: ${response.status}`);
    throw new UserFacingError("Transcription couldn't start. Please try again.");
  }
  const data: { id: string } = await response.json();
  const jobID = data.id;
  try {
  const startedAt = Date.now();
  // 2.5 minutes, so the Claude feedback call still fits in the route's 200-second maxDuration
  const limitMs = 150*1000;
  // Polling loop. The time limit stops it from running forever if AssemblyAI never finishes.
  while (true){
    if (Date.now() - startedAt > limitMs){
      throw new UserFacingError("Transcription took too long. Try a shorter recording.");
    }
    const response = await fetch(`https://api.assemblyai.com/v2/transcript/${jobID}`,{
      headers: { authorization: assemblyKey},
    });
    if (!response.ok) {
      console.error(`Checking transcription failed: ${response.status}`);
      throw new UserFacingError("Transcription was interrupted. Please try again.");
    }
    const result: {
      status: string;
      error?: string;
      text: string | null;
      words: { text: string; start: number; end: number; confidence: number }[] | null;
      audio_duration: number | null;
    } = await response.json();
    if (result.status === "completed"){
      if (!result.words || result.words.length === 0){
        throw new UserFacingError("No speech detected in the recording. Check the mic or try getting closer.");
      }
      const transcript: Transcript = {
        text: result.text ?? "",
        words: (result.words ?? []).map((word) => ({
          text: word.text,
          start: word.start,
          end: word.end,
          confidence: word.confidence,
        })),
        // AssemblyAI reports the length in seconds but our app uses milliseconds everywhere
        durationMs: Math.min((result.audio_duration ?? 0) * 1000, MAX_AUDIO_MS),
      };
      return transcript;
    }
    if (result.status === "error"){
      console.error(`Transcription failed: ${result.error}`);
      throw new UserFacingError("Transcription failed. Please try again.");
    }
    await new Promise((resolve) => setTimeout(resolve, 5000));
  }
  } finally {
    // Privacy: whatever happened (success, error, timeout), ask AssemblyAI to delete its copy of the audio and text
    await deleteFromAssemblyAI(jobID, assemblyKey);
  }
}
// Asks AssemblyAI to delete a finished transcript (and the audio it was made from) from their
// servers. Written by Claude at Rian's request for the privacy fixes. A failure here only gets
// logged: the user already has their transcript, so it shouldn't make the analysis fail.
async function deleteFromAssemblyAI(jobID: string, assemblyKey: string) {
  try {
    const response = await fetch(`https://api.assemblyai.com/v2/transcript/${jobID}`, {
      method: "DELETE",
      headers: { authorization: assemblyKey },
    });
    if (!response.ok) {
      console.error(`Deleting transcript ${jobID} from AssemblyAI failed: ${response.status}`);
    }
  } catch {
    console.error(`Deleting transcript ${jobID} from AssemblyAI failed: no response`);
  }
}
