# Feature map

Where each practice feature lives in the code, so you can open one feature and see all of its pieces.
Shared plumbing is listed at the bottom.

## Topic mode (type what your speech is about)

A popup asks for your topic, or you can choose "Go topic-free". Get feedback rejects keysmash topics. An
accepted topic sets the pace target for that kind of speech and adds tips for that topic.

| Piece | File |
|---|---|
| Speech types and their pace targets | `lib/topic/speech-types.ts` |
| Free keysmash check (browser and server) | `lib/topic/check-topic.ts` |
| Claude topic check (server, before transcription) | `lib/topic/classify-topic.ts` |
| Topic popup | `components/topic/topic-dialog.tsx` |
| "Can't evaluate that topic" popup | `components/topic/topic-rejected-dialog.tsx` |
| Topic line above the buttons | `components/topic/topic-bar.tsx` |
| Results section (on topic, tips) | `components/topic/topic-review.tsx` |

## Live filler counter (Record page)

Starts on for Impromptu and off for free practice, and a switch changes it. While you record, the browser's
speech recognition counts your ums. It only starts on by itself when it can run on your device; otherwise it
stays off and the switch says where the audio goes before you turn it on.

| Piece | File |
|---|---|
| Browser speech-recognition wrapper and support check | `lib/live-fillers/speech-recognition.ts` |
| Counting fillers in live text (same list as the results) | `lib/live-fillers/count-fillers.ts` |
| Hook: listen while recording, keep the count | `components/live-fillers/use-live-fillers.ts` |
| On/off switch with the privacy line | `components/live-fillers/live-filler-toggle.tsx` |
| The running count | `components/live-fillers/live-filler-counter.tsx` |

## Script mode (practice a written speech)

Paste your script, speak, and see what you skipped, what you added, and your pace in each part. The
comparison is done in code. Claude only adds a comment and tips.

| Piece | File |
|---|---|
| Types | `lib/script/types.ts` |
| Compare script with transcript (word matching, per-part pace) | `lib/script/compare-script.ts` |
| Script popup | `components/script/script-dialog.tsx` |
| Script line with "Show my script" | `components/script/script-bar.tsx` |
| Hook: the script and its popup | `components/script/use-script.tsx` |
| Results section | `components/script/script-review.tsx` |

## Redo a speech (side-by-side compare)

"Redo this speech" on a results page opens `/record?redo=<id>`, which reuses the earlier topic and script. The
new results then start with both takes side by side.

| Piece | File |
|---|---|
| Read `?redo=` and load the earlier take | `lib/redo/load-redo.ts` |
| Hook used by the Record page | `components/redo/use-redo.ts` |
| "Redoing ..." banner | `components/redo/redo-banner.tsx` |
| Side-by-side table on results | `components/redo/redo-compare.tsx` |
| "Redo this speech" button | `app/(app)/history/[id]/page.tsx` |

## Impromptu mode

| Piece | File |
|---|---|
| Topic list, lengths (0:30 to 5:00), time rating | `lib/impromptu/topics.ts` |
| The `/impromptu` page (same recorder as `/record`, impromptu mode) | `app/(app)/impromptu/page.tsx` |
| Impromptu setup, length stepper and countdown | `components/record/practice-recorder.tsx` |
| Topic reel animation | `components/impromptu/topic-reel.tsx` |
| "How impromptu works" popup (first visit) | `components/impromptu/impromptu-intro.tsx` |
| Results section | `components/results/impromptu-review.tsx` |

## Video practice (body language with an interactive outline)

Upload a video, or turn on Camera on the Record and Impromptu pages. The browser shrinks the video, pulls out
the sound and tracks 19 body points (MediaPipe, served from our own site), so the original file never leaves
the device. The server re-checks the MP4 bytes and the tracking file, works out the flags itself, and asks
Claude for notes (with up to 4 still frames unless turned off; never stored). Results add a body language
section: the video with the outline drawn over it, pausing at each flag with that part in red. Videos are
deleted after 90 days (email a week before if Resend is set up; the page warns from 14 days); the notes stay.

| Piece | File |
|---|---|
| Database columns, private `videos` bucket, storage rules | `supabase/migrations/0014_videos.sql` |
| Limits (length, size, uploads per hour/day, 90 days) | `lib/video/limits.ts` |
| Tracking file format and its strict check | `lib/body/pose.ts` |
| Picking the speaker out of everyone in view | `lib/body/pick-speaker.ts` |
| Flag rules (arms crossed, sway, look away/down, face touch) and good moments | `lib/body/analyze.ts` |
| Flag wording and fallback notes | `lib/body/copy.ts` |
| Claude body language notes (server) | `lib/body/body-feedback.ts` |
| Server checks (MP4 length, frames, upload limits) | `lib/video/server-checks.ts` |
| One-time upload link / finish check | `app/api/recordings/[id]/video/start/route.ts`, `.../finish/route.ts` |
| 90-day warning and deletion (Vercel Cron) | `app/api/cron/videos/route.ts`, `vercel.json`, `lib/email/send-email.ts` |
| Preparing a video in the browser | `lib/video/prepare-video.ts`, `lib/video/pose-landmarker.ts` |
| Drawing the outline, live angle numbers, clicking a part | `lib/video/draw-pose.ts` |
| Consent popup, frames setting, prep hook | `components/video/use-video-prep.tsx`, `components/video/frames-bar.tsx` |
| Analysis screen | `components/video/video-prep-screen.tsx` |
| Interactive player | `components/video/pose-player.tsx` |
| Results section | `components/video/body-language-section.tsx` |
| MediaPipe files copied into `public/mediapipe` | `scripts/copy-mediapipe.mjs` |
| Tests (`npm run test:body`) | `tests/body.test.ts` |

## Shared plumbing

| Piece | File |
|---|---|
| "Get feedback" step: checks the topic, uploads, sends topic, script and redo | `components/practice/use-get-feedback.tsx` |
| Upload a file and call the analyze route | `lib/upload-recording.ts` |
| Analyze route: checks, transcription, feedback, save | `app/api/recordings/[id]/analyze/route.ts` |
| Feedback pipeline | `lib/feedback/getFeedback.ts` |
| Prompt (base plus optional impromptu, topic and script sections) | `lib/feedback/buildPrompt.ts` |
| Reading Claude's reply safely | `lib/feedback/anthropic.ts` |
| Saved feedback shape (`feedback.topic`, `.script`, `.redoOf`) | `lib/feedback/types.ts` |
| Results page layout | `components/results/results-view.tsx` |

Topic, script and redo data are stored inside the `feedback` column, which only the server writes, so none of
these features needed a database migration.
