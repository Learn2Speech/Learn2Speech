# Video feature archive

The video body-language feature (upload a video or record with the camera, then get body language flags,
good moments, live angle numbers and an interactive outline player) was built in December 2026 and taken
out of the app on 2026-12-19. Nothing is lost: it is saved in git.

## Where it is

| What | Name | Commit |
|---|---|---|
| Tag (never moves) | `archive/video-feature-2026-12-19` | `d92c575`, main as it was with video live |
| Branch (same point) | `archive/video-feature` | `d92c575` |
| The original pull requests | #64 (feature), #66 (own page and menu item), #67 (follow the speaker, good moments, live angles) | |

Everything that was removed is under these paths in that tag: `components/video/`, `lib/body/`, `lib/video/`,
`lib/email/` (kept in the app now, it sends the Contact emails), `app/api/cron/videos/`,
`app/api/recordings/[id]/video/`, `app/(app)/video/`, `scripts/copy-mediapipe.mjs`, `public/mediapipe/`,
`tests/body.test.ts`, `vercel.json` (the daily clean-up job), and the video parts of the upload page, the
recorder, the results page, History, the Privacy Policy, `next.config.ts` and `app/globals.css`.

## What was left in place on purpose

- **Migration `0014_videos.sql`** is already run on the main Supabase project (private `videos` bucket, the
  video columns on `recordings`, `video_log`). The file stays in `supabase/migrations/`.
- **Delete still cleans up videos.** The Delete recording buttons and Delete account still remove any file in
  the `videos` bucket, so leftover test videos can't be orphaned.
- **The video columns** in `lib/recording-types.ts`.
- **`lib/email/send-email.ts`** (used by the Contact page).

## Bringing it back

1. Branch from main: `git switch -c feature/video-return`.
2. Compare what changed: `git diff archive/video-feature-2026-12-19 main` lists everything taken out. The
   simplest way back is to restore the video-only paths from the tag, then re-apply the small edits in the
   shared files (upload page, recorder, `use-get-feedback`, `upload-recording`, the analyze route, results,
   History, Privacy, `next.config.ts`, `globals.css`, `package.json`).
   `git checkout archive/video-feature-2026-12-19 -- components/video lib/body lib/video app/api/cron app/api/recordings/[id]/video "app/(app)/video" scripts public/mediapipe tests/body.test.ts vercel.json`
3. Put back `mediabunny` 1.66.3, `@mediapipe/tasks-vision` 1.2.3 and `zod` 4.6.7, and the `predev` and
   `prebuild` scripts that run `scripts/copy-mediapipe.mjs`. Add `/public/mediapipe/*.js` and `*.wasm` back to `.gitignore`.
4. Set `CRON_SECRET` in Vercel (16+ characters) for the 90-day clean-up. `RESEND_API_KEY` and `EMAIL_FROM` are
   optional (they send the warning email).
5. Replace the "Video feature incoming!" item in `components/site-nav.tsx` with a link to `/video`.
6. Before shipping, check the open items: a real-person test video on the live site (the speaker pick was
   never tested on a real video), the two-account security test, and the upload error reported on 2026-12-13
   (not diagnosed; get the exact message first).
