-- The topic a Contact message was sorted into (lib/contact/topics.ts), for the weekly recap. Empty for messages
-- sent before this. No check constraint: the list lives in the code and only the server writes here.
alter table public.feedback add column topic text;
