-- !!! RUN THIS ONLY ON THE MAIN SUPABASE PROJECT (shhfkogdpuksejhunatd) !!!
-- !!! NEVER run it on the CAC judges' project (lkrjkuhjtabcoxhjnetu).  !!!
--
-- Q&A practice after an impromptu run (lib/qa, app/api/qa, app/questions). Only adds new tables: nothing that
-- exists is changed. Answer audio is never stored anywhere; these tables hold text only.
--
-- Who can do what: row level security is on for every table. People may READ their own rounds, answers and flags,
-- nothing else. All writes go through the server (service role key) after it has checked who is asking, so nobody
-- can write a score, a question or a usage count themselves.
-- Deleting a recording or an account deletes its rounds, answers and flags (foreign keys, on delete cascade).

-- One round of questions about one recording
create table public.qa_rounds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  recording_id uuid not null references public.recordings (id) on delete cascade,
  difficulty text not null check (difficulty in ('friendly', 'judge', 'grill')),
  -- [{ "text": "...", "flagId": "<uuid>" | null }], written by the server only (Claude's questions, or flagged ones)
  questions jsonb not null check (jsonb_typeof(questions) = 'array' and jsonb_array_length(questions) between 1 and 8),
  from_flags boolean not null default false, -- "Practice flagged": no question call was made
  status text not null default 'active' check (status in ('active', 'done')),
  current_index smallint not null default 0 check (current_index between 0 and 8),
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
create index qa_rounds_recording on public.qa_rounds (recording_id, created_at desc);
create index qa_rounds_user on public.qa_rounds (user_id);
-- at most one unfinished round per recording, so two taps on Start can't make two
create unique index qa_rounds_one_active on public.qa_rounds (recording_id) where status = 'active';

-- One try at one question. The unique key is the lock that stops paying twice: a second request for the same
-- question and attempt finds the row and gets nothing new. Attempt 2 is the one "Try again".
create table public.qa_answers (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references public.qa_rounds (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  question_index smallint not null check (question_index between 0 and 7),
  attempt smallint not null check (attempt in (1, 2)),
  -- transcribing -> evaluating -> done; silent = no words heard (may be answered again); failed = see below
  status text not null default 'transcribing' check (status in ('transcribing', 'evaluating', 'done', 'failed', 'silent')),
  transcript text check (char_length(transcript) <= 4000),
  duration_ms integer check (duration_ms between 0 and 120000),
  filler_count smallint check (filler_count between 0 and 1000),
  evaluation jsonb, -- { reaction, answered, support, clarity, tip, stronger }, checked by the server before saving
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (round_id, question_index, attempt)
);
create index qa_answers_user on public.qa_answers (user_id);

-- Questions someone wants to practice again. Keeps the first and the latest evaluation.
create table public.qa_flags (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  recording_id uuid not null references public.recordings (id) on delete cascade,
  question text not null check (char_length(question) between 1 and 300),
  difficulty text not null check (difficulty in ('friendly', 'judge', 'grill')),
  first_evaluation jsonb not null,
  latest_evaluation jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (recording_id, question)
);
create index qa_flags_user on public.qa_flags (user_id);

-- The spend limits count these rows (lib/qa/limits.ts). Separate from the tables above so deleting a recording
-- doesn't give back today's rounds or answers. Deleting an account keeps the rows with no user on them (like
-- analysis_log after 0013): just a kind and a time.
create table public.qa_usage_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  kind text not null check (kind in ('round', 'answer')),
  created_at timestamptz not null default now()
);
create index qa_usage_kind_created on public.qa_usage_log (kind, created_at);
create index qa_usage_user_kind_created on public.qa_usage_log (user_id, kind, created_at);

alter table public.qa_rounds enable row level security;
alter table public.qa_answers enable row level security;
alter table public.qa_flags enable row level security;
alter table public.qa_usage_log enable row level security;

-- Read your own rows. (select auth.uid()) is evaluated once per query instead of once per row.
create policy "Read own Q&A rounds" on public.qa_rounds for select to authenticated using ((select auth.uid()) = user_id);
create policy "Read own Q&A answers" on public.qa_answers for select to authenticated using ((select auth.uid()) = user_id);
create policy "Read own Q&A flags" on public.qa_flags for select to authenticated using ((select auth.uid()) = user_id);
-- qa_usage_log: no policies, so only the server can read or write it.

-- Belt and braces: even if a policy is added by mistake later, browsers can't write these tables.
revoke insert, update, delete on public.qa_rounds, public.qa_answers, public.qa_flags from anon, authenticated;
revoke all on public.qa_usage_log from anon, authenticated;
