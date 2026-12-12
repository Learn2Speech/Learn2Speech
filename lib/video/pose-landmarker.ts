// Browser only. Loads Google's MediaPipe body tracker once per page. Its code and model are served from
// our own site (/mediapipe, copied there by scripts/copy-mediapipe.mjs), so nothing loads from elsewhere
// and the video never leaves the device for tracking.
import { FilesetResolver, PoseLandmarker } from "@mediapipe/tasks-vision";

let loading: Promise<PoseLandmarker> | null = null;
let lastTimestamp = 0; // the tracker needs ever-increasing timestamps, even across videos

export function loadPoseLandmarker(): Promise<PoseLandmarker> {
  loading ??= (async () => {
    const files = await FilesetResolver.forVisionTasks("/mediapipe");
    const options = (delegate: "GPU" | "CPU") => ({
      baseOptions: { modelAssetPath: "/mediapipe/pose_landmarker_lite.task", delegate },
      runningMode: "VIDEO" as const,
      numPoses: 4, // everyone in view; lib/body/pick-speaker.ts keeps only the speaker
    });
    try {
      return await PoseLandmarker.createFromOptions(files, options("GPU"));
    } catch {
      return PoseLandmarker.createFromOptions(files, options("CPU")); // no usable graphics chip
    }
  })();
  loading.catch(() => { loading = null; }); // let a later try start over
  return loading;
}

// A timestamp base for a new video, past anything the tracker has seen
export function nextTimestampBase() {
  return lastTimestamp + 1000;
}
export function noteTimestamp(ms: number) {
  lastTimestamp = Math.max(lastTimestamp, ms);
}
