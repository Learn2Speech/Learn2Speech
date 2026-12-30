-- !!! RUN THIS ONLY ON THE MAIN SUPABASE PROJECT (shhfkogdpuksejhunatd) !!!
-- !!! NEVER run it on the CAC judges' project (lkrjkuhjtabcoxhjnetu).  !!!
--
-- Interview mode (lib/interview, app/interview): Q&A rounds that aren't about a recording. Additive only:
-- - Every row that exists today is a speech round (or flag) with a recording, so it gets kind 'speech' and passes
--   every check below. Code that doesn't know about kind keeps working: it never sends kind, so 'speech' is used.
-- - recording_id may now be empty, but only when kind isn't 'speech' (the check ties them together).
-- - One unfinished round per person per kind for rounds without a recording (speech rounds keep one per recording).
-- - Flags without a recording are unique per person, kind and question.
-- Access rules don't change: people may still only read their own rows (user_id), and only the server writes.

alter table public.qa_rounds add column if not exists kind text not null default 'speech'
  check (kind in ('speech', 'interview', 'rebuttal'));
-- what a round without a recording is about, e.g. { "type": "college", "purpose": "..." }; written by the server only
alter table public.qa_rounds add column if not exists context jsonb
  check (context is null or jsonb_typeof(context) = 'object');
alter table public.qa_rounds alter column recording_id drop not null;
alter table public.qa_rounds add constraint qa_rounds_kind_recording
  check ((kind = 'speech') = (recording_id is not null));
create unique index if not exists qa_rounds_one_active_kind on public.qa_rounds (user_id, kind)
  where status = 'active' and kind <> 'speech';
create index if not exists qa_rounds_user_kind on public.qa_rounds (user_id, kind, created_at desc);

alter table public.qa_flags add column if not exists kind text not null default 'speech'
  check (kind in ('speech', 'interview', 'rebuttal'));
alter table public.qa_flags alter column recording_id drop not null;
alter table public.qa_flags add constraint qa_flags_kind_recording
  check ((kind = 'speech') = (recording_id is not null));
create unique index if not exists qa_flags_one_per_question on public.qa_flags (user_id, kind, question)
  where kind <> 'speech';
