-- Feedback sent from the Contact page (app/api/contact/route.ts). Only the server writes and reads it, with the
-- service role key, after checking who the user is: row level security is on with no policies, so users can't
-- read anyone's feedback (or even their own) or write rows directly. Deleting an account deletes its feedback.
create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('Feedback', 'Report a problem', 'Question', 'Sponsoring')),
  message text not null check (char_length(message) between 1 and 1500),
  junk boolean not null default false,   -- the Claude check thought it wasn't real feedback; kept, but not emailed
  emailed boolean not null default false, -- the team inbox got it
  created_at timestamptz not null default now()
);

alter table public.feedback enable row level security;

-- the daily limit counts a user's recent rows
create index feedback_user_created on public.feedback (user_id, created_at);
