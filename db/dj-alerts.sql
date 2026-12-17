-- Apply before deploying the radio-dj controls. No action opts anyone in.
-- The two columns are updated only by the producer's take / cut commands.
alter table public.sbfm_dj_slots
  add column if not exists push_muted boolean not null default false,
  add column if not exists push_take bigint not null default 0;

create table if not exists public.sbfm_dj_push_key (
  singleton boolean primary key default true check (singleton),
  seed text not null default (gen_random_uuid()::text || gen_random_uuid()::text)
);
create table if not exists public.sbfm_dj_devices (
  owner_id uuid not null references public.profiles(id) on delete cascade,
  fingerprint text not null check(length(fingerprint) = 64),
  subscription jsonb not null check(jsonb_typeof(subscription) = 'object'),
  last_incident text,
  primary key (owner_id, fingerprint)
);
alter table public.sbfm_dj_push_key enable row level security;
alter table public.sbfm_dj_devices enable row level security;
revoke all on public.sbfm_dj_push_key, public.sbfm_dj_devices from public, anon, authenticated, service_role;
grant select on public.sbfm_dj_push_key to service_role;
grant select,insert,update,delete on public.sbfm_dj_devices to service_role;
insert into public.sbfm_dj_push_key (singleton) values (true) on conflict do nothing;

-- Claim once per device per failed handover. Concurrent cron requests race
-- on the same row, so only the winner receives a subscription to notify.
create or replace function public.sbfm_claim_dj_alerts()
returns table(owner_id uuid, fingerprint text, subscription jsonb, incident text, finishes bigint)
language sql volatile security invoker set search_path = '' as $$
  with clock as (
    select floor(extract(epoch from statement_timestamp())*1000)::bigint as ms
  ), issue as (
    select c.owner_id, s.id::text || ':' || s.push_take::text as incident, s.finishes
    from public.sbfm_dj_slots s
    cross join clock t
    join public.sbfm_dj_control c on c.singleton
    join public.profiles p on p.id=c.owner_id and p.role='admin'
    where s.begins <= t.ms and s.finishes > t.ms and not s.push_muted
      and (
        (s.state='live' and (s.received is null or s.received <= t.ms-8000))
        or (s.state not in ('live','cancelled') and (
          s.push_take > 0 or t.ms >= s.begins+90000
        ))
      )
    order by s.begins limit 1
  )
  update public.sbfm_dj_devices d set last_incident=i.incident
  from issue i
  where d.owner_id=i.owner_id and d.last_incident is distinct from i.incident
  returning d.owner_id, d.fingerprint, d.subscription, i.incident, i.finishes;
$$;
revoke all on function public.sbfm_claim_dj_alerts() from public, anon, authenticated;
grant execute on function public.sbfm_claim_dj_alerts() to service_role;
