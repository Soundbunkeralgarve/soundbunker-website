-- SoundBunker FM • one replaceable list of public presenter cues.
begin;
create table if not exists public.radio_booth (
  singleton boolean primary key default true check(singleton),
  segments jsonb not null default '[]'::jsonb check (
    jsonb_typeof(segments)='array'
    and jsonb_array_length(segments)<=64
    and octet_length(segments::text)<=16384
  )
);
alter table public.radio_booth enable row level security;
revoke all on table public.radio_booth from public, anon, authenticated;
grant select,insert,update on table public.radio_booth to service_role;
commit;
