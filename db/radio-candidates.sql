-- Per-show planning candidates only. Separate from editable fields and the stream.
begin;
alter table public.radio_plan add column if not exists picks jsonb not null default '{}'::jsonb
  check(jsonb_typeof(picks)='object' and octet_length(picks::text)<=2097152);
alter table public.radio_plan add column if not exists scanned_at timestamptz;
commit;
