-- !!! RUN THIS ONLY ON THE MAIN SUPABASE PROJECT (shhfkogdpuksejhunatd) !!!
-- !!! NEVER run it on the CAC judges' project (lkrjkuhjtabcoxhjnetu).  !!!
--
-- Self-serve "Delete account" removed that person's analysis_log rows too, so the app-wide limits
-- (lib/limits.ts) could be reset by signing up, using them and deleting the account, over and over.
-- Now the rows stay, with no user on them: just the time an analysis ran.
alter table public.analysis_log alter column user_id drop not null;
alter table public.analysis_log drop constraint analysis_log_user_id_fkey;
alter table public.analysis_log add constraint analysis_log_user_id_fkey
  foreign key (user_id) references auth.users(id) on delete set null;
