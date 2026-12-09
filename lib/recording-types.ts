// Shape of one row in the `recordings` table, including the columns added in
// migration 0003. The History page, the upload page and the analyze route all
// read these rows, so they share this one description.
import type { Transcript } from "@/lib/transcription/types";
import type { SpeechMetrics } from "@/lib/metrics/types";
import type { CoachingFeedback } from "@/lib/feedback/types";

// Must match the `check` on the status column in 0003_recordings_results.sql.
export type RecordingStatus = "uploaded" | "analyzing" | "done" | "failed";

export type Recording = {
  id: string;
  user_id: string;
  file_path: string;
  original_name: string;
  size_bytes: number;
  created_at: string; // the database sends timestamps as text

  status: RecordingStatus;
  // null until the analysis finishes (and stays null if it fails)
  transcript: Transcript | null;
  metrics: SpeechMetrics | null;
  feedback: CoachingFeedback | null;
  duration_ms: number | null;
  error_message: string | null; // only filled in when status is "failed"

  // impromptu runs only (migration 0008): the topic from lib/impromptu/topics.ts and the target
  // length in seconds (60, 120 or 180). Both null for normal recordings and uploads.
  topic: string | null;
  target_seconds: number | null;

  // video practice (migration 0014). Only the server writes these. Paths are null for audio recordings,
  // and again after the 90-day clean-up deletes the video (video_deleted_at is then set; results stay).
  media_kind: "audio" | "video";
  video_path: string | null;
  pose_path: string | null;
  video_size_bytes: number | null;
  video_expires_at: string | null;
  video_warned_at: string | null;
  video_deleted_at: string | null;
};
