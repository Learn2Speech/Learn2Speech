-- !!! RUN THIS ONLY ON THE MAIN SUPABASE PROJECT (shhfkogdpuksejhunatd) !!!
-- !!! NEVER run it on the CAC judges' project (lkrjkuhjtabcoxhjnetu).  !!!
--
-- Q&A natural voices (lib/qa/voice-limits.ts): each voice clip is counted in qa_usage_log as kind 'voice', so the
-- daily and monthly limits can be checked. This only widens the list of allowed kinds: no rows change, nothing is
-- removed, and the table's access rules (server only) stay as they are. Until this runs, the coach simply uses the
-- device's own voice.
alter table public.qa_usage_log drop constraint if exists qa_usage_log_kind_check;
alter table public.qa_usage_log add constraint qa_usage_log_kind_check check (kind in ('round', 'answer', 'voice'));
