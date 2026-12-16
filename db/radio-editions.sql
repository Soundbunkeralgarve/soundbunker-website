-- Private daily radio copy, containing only original scripts and public source URLs.
create table public.radio_editions (
  edition_date date primary key,
  prepared_at timestamptz not null default now(),
  segments jsonb not null check (jsonb_typeof(segments)='array' and jsonb_array_length(segments) between 1 and 8 and octet_length(segments::text) < 28000)
);
alter table public.radio_editions enable row level security;
revoke all on table public.radio_editions from public, anon, authenticated;
grant select on table public.radio_editions to service_role;
