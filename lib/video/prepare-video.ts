// Browser only. Gets a video ready on the user's own device, before anything is uploaded:
//   1. Shrink it: at most 960 px on its longest side, about 0.9 Mbit/s, saved as MP4 with the header at
//      the front (so the server can read its length), turned upright. Keeps it under the 50 MB limit.
//   2. Pull out the sound as a small 16 kHz WAV, which goes through the normal transcription pipeline.
//   3. Track the body with MediaPipe, about 10 times a second (lib/body/pose.ts format).
//   4. If allowed, grab up to 4 small still frames at the flagged moments for Claude (never stored).
// Uses Mediabunny (WebCodecs) for 1, 2 and the frames; it runs faster than real time on most computers.
import { pickSpeaker, speakerScore } from "@/lib/body/pick-speaker";
import {
  ALL_FORMATS, BlobSource, BufferSource, BufferTarget, CanvasSink, Conversion, Input, Mp4OutputFormat, Output, Quality,
  WavOutputFormat, getFirstEncodableAudioCodec, getFirstEncodableVideoCodec,
} from "mediabunny";
import { encodeLandmarks, type PoseTrack } from "@/lib/body/pose";
import { analyzeBody, pickFrameTimes } from "@/lib/body/analyze";
import { loadPoseLandmarker, nextTimestampBase, noteTimestamp } from "@/lib/video/pose-landmarker";
import {
  AUDIO_BITRATE, FRAME_MAX_BYTES, FRAME_MAX_COUNT, FRAME_MAX_SIDE, VIDEO_BITRATE, VIDEO_INPUT_MAX_BYTES, VIDEO_MAX_BYTES,
  VIDEO_MAX_SECONDS, VIDEO_MAX_SIDE, VIDEO_MIN_SECONDS,
} from "@/lib/video/limits";

export class VideoPrepError extends Error {}

export type PrepStage = "shrink" | "audio" | "body" | "frames";
export type PrepProgress = {
  stage: PrepStage;
  percent: number; // 0-100 overall
  framesDone?: number;
  framesTotal?: number;
  preview?: { canvas: HTMLCanvasElement | OffscreenCanvas; pose: number[] | null };
};

export type PreparedVideo = {
  video: Blob; // the shrunk MP4 that gets stored
  audio: File; // the WAV that gets transcribed
  pose: PoseTrack;
  frames: { time: number; data: string }[];
  durationMs: number;
  name: string; // the original file name, shown in History
};

const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export function videoSupported() {
  return typeof window !== "undefined" && "VideoEncoder" in window && "VideoDecoder" in window && "AudioEncoder" in window;
}

async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function canvasToJpeg(canvas: HTMLCanvasElement | OffscreenCanvas, quality: number): Promise<Blob> {
  if ("convertToBlob" in canvas) return canvas.convertToBlob({ type: "image/jpeg", quality });
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("no blob"))), "image/jpeg", quality));
}

export async function prepareVideo(file: File, options: { sendFrames: boolean; onProgress: (p: PrepProgress) => void; signal?: AbortSignal }): Promise<PreparedVideo> {
  const { onProgress, signal } = options;
  const stop = () => { if (signal?.aborted) throw new VideoPrepError("Stopped."); };
  if (!videoSupported()) {
    throw new VideoPrepError("This browser can't prepare videos. Use the latest Chrome, Edge, Safari or Firefox on a computer or phone.");
  }
  if (file.size > VIDEO_INPUT_MAX_BYTES) throw new VideoPrepError("That file is over 2 GB. Try a shorter video.");

  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  let stored: Input | null = null;
  try {
    const track = await input.getPrimaryVideoTrack().catch(() => null);
    if (!track) throw new VideoPrepError("We couldn't find any video in that file. Try an MP4 or MOV from your phone or camera.");
    const sound = await input.getPrimaryAudioTrack();
    if (!sound) throw new VideoPrepError("That video has no sound, so there's nothing to transcribe. Record one with your voice.");
    if (!(await track.canDecode()) || !(await sound.canDecode())) {
      throw new VideoPrepError("This browser can't read that video's format. Try an MP4 from your phone, or use Chrome.");
    }
    const seconds = await input.computeDuration();
    if (seconds > VIDEO_MAX_SECONDS + 1) throw new VideoPrepError(`Videos can be up to 5 minutes. This one is ${clock(seconds)}. Trim it and try again.`);
    if (seconds < VIDEO_MIN_SECONDS) throw new VideoPrepError("That video is too short. Speak for at least a few seconds.");
    stop();

    // 1) shrink
    const scale = Math.min(1, VIDEO_MAX_SIDE / Math.max(track.displayWidth, track.displayHeight));
    const width = even(track.displayWidth * scale);
    const height = even(track.displayHeight * scale);
    const videoCodec = await getFirstEncodableVideoCodec(["avc", "vp9", "av1"], { width, height, bitrate: VIDEO_BITRATE });
    const audioCodec = await getFirstEncodableAudioCodec(["aac", "opus"], { numberOfChannels: 1, sampleRate: 48000, bitrate: AUDIO_BITRATE });
    if (!videoCodec || !audioCodec) throw new VideoPrepError("This browser can't save videos. Try the latest Chrome or Edge.");
    const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target: new BufferTarget() });
    const shrink = await Conversion.init({
      input, output, tracks: "primary", showWarnings: false,
      video: { width, height, fit: "contain", codec: videoCodec, quality: new Quality({ bitrate: VIDEO_BITRATE }), forceTranscode: true, allowTransformationMetadata: false, keyFrameInterval: 2 },
      audio: { codec: audioCodec, numberOfChannels: 1, sampleRate: 48000, quality: new Quality({ bitrate: AUDIO_BITRATE }) },
    });
    if (!shrink.isValid) throw new VideoPrepError("We couldn't convert that video. Try an MP4 from your phone.");
    shrink.onProgress = (p) => onProgress({ stage: "shrink", percent: Math.round(p * 35) });
    const cancelShrink = () => void shrink.cancel();
    signal?.addEventListener("abort", cancelShrink);
    await shrink.execute().catch((err) => { stop(); throw err; });
    signal?.removeEventListener("abort", cancelShrink);
    const buffer = output.target.buffer;
    if (!buffer) throw new VideoPrepError("We couldn't convert that video. Please try again.");
    const video = new Blob([buffer], { type: "video/mp4" });
    if (video.size > VIDEO_MAX_BYTES) throw new VideoPrepError("Even after shrinking, this video is over 50 MB. Try a shorter one.");
    stop();

    // 2) the sound, as a small WAV for transcription
    onProgress({ stage: "audio", percent: 36 });
    const wav = new Output({ format: new WavOutputFormat(), target: new BufferTarget() });
    const extract = await Conversion.init({
      input, output: wav, tracks: "primary", showWarnings: false,
      video: { discard: true },
      audio: { codec: "pcm-s16", numberOfChannels: 1, sampleRate: 16000 },
    });
    extract.onProgress = (p) => onProgress({ stage: "audio", percent: 36 + Math.round(p * 6) });
    await extract.execute();
    if (!wav.target.buffer) throw new VideoPrepError("We couldn't read the sound in that video.");
    const base = file.name.replace(/\.[^.]+$/, "").slice(0, 150) || "video";
    const audio = new File([wav.target.buffer], `${base}.wav`, { type: "audio/wav" });
    stop();

    // 3) body tracking on the stored (shrunk, upright) video, so the outline lines up with playback
    stored = new Input({ source: new BufferSource(buffer), formats: ALL_FORMATS });
    const storedTrack = await stored.getPrimaryVideoTrack();
    if (!storedTrack) throw new VideoPrepError("We couldn't read the converted video. Please try again.");
    const durationMs = Math.round((await stored.computeDuration()) * 1000);
    const fps = durationMs <= 150_000 ? 10 : 8;
    const total = Math.floor((durationMs / 1000) * fps);
    // 640 px: big enough to find a speaker standing far back on a stage
    const trackScale = Math.min(1, 640 / Math.max(width, height));
    const sink = new CanvasSink(storedTrack, { width: even(width * trackScale), height: even(height * trackScale), fit: "fill", poolSize: 2 });
    const landmarker = await loadPoseLandmarker().catch(() => {
      throw new VideoPrepError("The body tracker didn't load. Check your connection and try again.");
    });
    const tsBase = nextTimestampBase();
    const times = Array.from({ length: total }, (_, i) => i / fps);
    const everyone: number[][][] = []; // all people found in each frame; the speaker is picked after
    let i = 0;
    for await (const wrapped of sink.canvasesAtTimestamps(times)) {
      stop();
      let encoded: number[] | null = null;
      if (wrapped) {
        const ts = tsBase + Math.round(times[i] * 1000);
        const result = landmarker.detectForVideo(wrapped.canvas, ts);
        noteTimestamp(ts);
        const people = result.landmarks.map((l) => encodeLandmarks(l));
        everyone.push(people);
        // the preview shows the most speaker-like person so far (the final pick follows one person)
        encoded = people.reduce<number[] | null>((a, p) => (!a || speakerScore(p) > speakerScore(a) ? p : a), null);
      } else {
        everyone.push([]);
      }
      i++;
      if (i % 3 === 0 || i === total) {
        onProgress({
          stage: "body", percent: 42 + Math.round((i / Math.max(1, total)) * 50), framesDone: i, framesTotal: total,
          preview: wrapped ? { canvas: wrapped.canvas, pose: encoded } : undefined,
        });
      }
    }
    const pose: PoseTrack = { v: 1, fps, w: width, h: height, durationMs, frames: pickSpeaker(everyone) };

    // 4) still frames for Claude, only if the user allowed it
    const frames: PreparedVideo["frames"] = [];
    if (options.sendFrames) {
      onProgress({ stage: "frames", percent: 93 });
      const frameScale = Math.min(1, FRAME_MAX_SIDE / Math.max(width, height));
      const stills = new CanvasSink(storedTrack, { width: even(width * frameScale), height: even(height * frameScale), fit: "fill", poolSize: 1 });
      const picked = pickFrameTimes(analyzeBody(pose), durationMs, FRAME_MAX_COUNT);
      let k = 0;
      for await (const wrapped of stills.canvasesAtTimestamps(picked.map((t) => t / 1000))) {
        const time = picked[k++];
        if (!wrapped) continue;
        let jpeg = await canvasToJpeg(wrapped.canvas, 0.7);
        if (jpeg.size > FRAME_MAX_BYTES) jpeg = await canvasToJpeg(wrapped.canvas, 0.45);
        if (jpeg.size <= FRAME_MAX_BYTES) frames.push({ time, data: await blobToDataUrl(jpeg) });
      }
    }
    onProgress({ stage: "frames", percent: 100 });
    return { video, audio, pose, frames, durationMs, name: file.name.slice(0, 200) };
  } catch (err) {
    if (err instanceof VideoPrepError) throw err;
    if (signal?.aborted) throw new VideoPrepError("Stopped.");
    console.error("Preparing the video failed", err);
    throw new VideoPrepError("We couldn't prepare that video. Try an MP4 from your phone, or a different browser.");
  } finally {
    input.dispose();
    stored?.dispose();
  }
}
