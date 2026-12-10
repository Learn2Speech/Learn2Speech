-- !!! RUN THIS ONLY ON THE MAIN SUPABASE PROJECT (shhfkogdpuksejhunatd) !!!
-- !!! NEVER run it on the CAC judges' project (lkrjkuhjtabcoxhjnetu).  !!!
--
-- Video practice with body language (feature/video-body-language).
-- Run this BEFORE deploying the matching code. It only adds things, so the old code keeps working.
-- (Numbered 0014 because open PRs already use 0011, 0012 and 0013.)
--
-- How videos are protected, layer by layer:
--   * A private bucket. Nothing in it has a public link; playback uses links the server signs for 10 minutes.
--   * Users can READ and DELETE files only inside their own folder (<their user id>/...).
--   * Users can NOT upload or overwrite anything here directly: there is no insert or update rule for them.
--     Uploads only work with a one-time signed upload link that the server makes after its checks
--     (login, confirmed email, rate limits, storage cap), for one exact path it picked itself.
--   * The new columns on recordings can only be written by the server (users were only ever granted
--     INSERT on a short column list, migrations 0005 and 0008, and have no UPDATE rule at all since 0004).

-- 1) The private bucket. 50 MB per file: the browser shrinks every video to fit before uploading.
--    Only MP4 videos and the gzipped body-tracking file (which only the server writes) are accepted.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('videos', 'videos', false, 52428800, array['video/mp4', 'application/gzip'])
on conflict (id) do nothing;

create policy "Users can read videos in their own folder"
on storage.objects
for select
to authenticated
using (bucket_id = 'videos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Users can delete videos in their own folder"
on storage.objects
for delete
to authenticated
using (bucket_id = 'videos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- 2) New columns on recordings. All stay empty for audio recordings.
alter table public.recordings
  add column if not exists media_kind text not null default 'audio',
  add column if not exists video_path text,          -- <user id>/<recording id>.mp4
  add column if not exists pose_path text,           -- <user id>/<recording id>.pose.json.gz (body tracking points)
  add column if not exists video_size_bytes bigint,
  add column if not exists video_expires_at timestamptz,  -- 90 days after upload; the daily clean-up deletes it then
  add column if not exists video_warned_at timestamptz,   -- when the "your video will be deleted soon" email went out
  add column if not exists video_deleted_at timestamptz;  -- when the clean-up deleted it (results stay)

alter table public.recordings
  add constraint recordings_media_kind_valid check (media_kind in ('audio', 'video')),
  -- paths must be exactly the ones the server builds, inside the owner's own folder
  add constraint recordings_video_path_valid check (
    video_path is null or (
      media_kind = 'video'
      and video_path = user_id::text || '/' || id::text || '.mp4'
    )
  ),
  add constraint recordings_pose_path_valid check (
    pose_path is null or (
      media_kind = 'video'
      and pose_path = user_id::text || '/' || id::text || '.pose.json.gz'
    )
  ),
  add constraint recordings_video_size_valid check (video_size_bytes is null or (video_size_bytes > 0 and video_size_bytes <= 52428800));

-- the daily clean-up looks for videos that are due, so keep that fast
create index if not exists recordings_video_expiry_idx on public.recordings (video_expires_at) where video_path is not null;

-- 3) One row per started video upload, for the limits (5 an hour, 15 a day). Counted here and not on
--    recordings, so deleting recordings doesn't reset the limit. RLS on with no rules: only the server
--    (service_role key) can read or write it.
create table if not exists public.video_log (
    id bigint generated always as identity primary key,
    user_id uuid not null references auth.users(id) on delete cascade,
    created_at timestamptz not null default now()
);
alter table public.video_log enable row level security;
create index if not exists video_log_user_time on public.video_log (user_id, created_at);
