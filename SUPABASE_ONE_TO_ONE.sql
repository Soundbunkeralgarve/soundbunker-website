begin;
create table if not exists public.tuition_projects (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 title text not null check (char_length(title) between 1 and 120),
 daw text not null check (char_length(daw) between 1 and 80),
 experience text not null check (experience in ('beginner','intermediate','advanced')),
 session_choice text not null check (session_choice in ('two_sessions')),
 workflow text not null check (workflow in ('client_daw','lofty_daw','unsure')),
 goals text not null check (char_length(goals) between 1 and 2000),
 reference_notes text not null default '' check (char_length(reference_notes)<=1000),
 availability text not null default '' check (char_length(availability)<=250),
 midi_keyboard text not null default '' check (char_length(midi_keyboard)<=120),
 stage text not null default 'requested' check (stage in ('requested','idea','production','arrangement','mixing','mastering','finished')),
 tutor_notes text not null default '' check (char_length(tutor_notes)<=4000),
 studio_notified boolean not null default false,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists tuition_projects_user_created_idx on public.tuition_projects(user_id,created_at desc);
create table if not exists public.tuition_sessions (
 id uuid primary key default gen_random_uuid(),
 project_id uuid not null references public.tuition_projects(id) on delete cascade,
 booking_id uuid not null unique references public.bookings(id),
 topic text not null default '' check (char_length(topic)<=160),
 meeting_url text not null default '' check (char_length(meeting_url)<=1500),
 audio_url text not null default '' check (char_length(audio_url)<=1500),
 recording_url text not null default '' check (char_length(recording_url)<=1500),
 recording_consent boolean not null default false,
 session_notes text not null default '' check (char_length(session_notes)<=4000),
 next_steps text not null default '' check (char_length(next_steps)<=2000),
 completed boolean not null default false,
 reminder_sent_at timestamptz,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 constraint tuition_recording_consent check (recording_url='' or recording_consent)
);
create index if not exists tuition_sessions_project_idx on public.tuition_sessions(project_id);
alter table public.tuition_projects enable row level security;
alter table public.tuition_sessions enable row level security;
-- All access goes through authenticated server endpoints with explicit ownership checks.
revoke all on public.tuition_projects,public.tuition_sessions from public,anon,authenticated;
grant select,insert,update,delete on public.tuition_projects,public.tuition_sessions to service_role;
commit;
begin;
create table if not exists public.tuition_package_followups (
 package_booking_id uuid primary key references public.bookings(id),
 second_booking_id uuid not null unique references public.bookings(id),
 created_at timestamptz not null default now()
);
alter table public.tuition_package_followups enable row level security;
revoke all on public.tuition_package_followups from public,anon,authenticated;
grant select,insert,update,delete on public.tuition_package_followups to service_role;
create or replace function public.reserve_tuition_followup(p_package uuid,p_user uuid,p_date date,p_time text)
returns public.bookings language plpgsql security invoker set search_path=public as $$
declare root public.bookings; child public.bookings; starts timestamptz;
begin
 perform pg_advisory_xact_lock(475166);
 select * into root from public.bookings where id=p_package for update;
 if not found or root.user_id is distinct from p_user or root.service_id<>'tuition-track-package'
  or root.status<>'confirmed' or root.stripe_session_id is null or coalesce(root.total_eur,0)<=0 or coalesce(root.paid_eur,0)<root.total_eur
 then raise exception 'A fully paid, confirmed track package is required'; end if;
 if p_time !~ '^(10|13|16):00$' then raise exception 'Choose an available time'; end if;
 starts:=(p_date::text||' '||p_time)::timestamp at time zone 'Europe/Lisbon';
 if starts<=now() or starts<=root.start_at then raise exception 'Choose a second session after your first session'; end if;
 select b.* into child from public.tuition_package_followups f join public.bookings b on b.id=f.second_booking_id where f.package_booking_id=root.id for update of b;
 if found then
  if child.status in ('confirmed','rescheduling') then return child; end if;
  if child.status='needs_attention' then raise exception 'The studio needs to check your second session'; end if;
  if child.status='pending' and child.expires_at>now() then
   if child.start_at=starts then return child; end if;
   raise exception 'Your second session is being confirmed. Retry the same time or contact the studio';
  end if;
  if child.status='fulfilling' then raise exception 'Your second session is being confirmed'; end if;
 end if;
 select * into child from public.reserve_site_booking(jsonb_build_object(
  'booking_ref',gen_random_uuid(),'user_id',p_user,'customer_name',root.customer_name,'customer_email',root.customer_email,
  'service_id','tuition-package-second','service_name','Build a track with Lofty · Included second 2-hour session',
  'local_date',p_date,'local_time',p_time,'start_at',starts,'end_at',starts+interval '2 hours',
  'deposit_eur',0,'total_eur',0,'gross_total_eur',0,'booking_details',jsonb_build_object('package_booking_id',root.id,'phone',root.booking_details->>'phone','tuition_project_id',root.booking_details->>'tuition_project_id')));
 insert into public.tuition_package_followups(package_booking_id,second_booking_id) values(root.id,child.id)
 on conflict(package_booking_id) do update set second_booking_id=excluded.second_booking_id;
 return child;
end $$;
create or replace function public.confirm_tuition_followup(p_package uuid,p_user uuid,p_booking uuid,p_calendar text)
returns public.bookings language plpgsql security invoker set search_path=public as $$
declare root public.bookings; child public.bookings;
begin
 perform pg_advisory_xact_lock(475166);
 select * into root from public.bookings where id=p_package for update;
 if not found or root.user_id is distinct from p_user or root.service_id<>'tuition-track-package'
  or root.status<>'confirmed' or root.stripe_session_id is null or coalesce(root.total_eur,0)<=0 or coalesce(root.paid_eur,0)<root.total_eur
 then raise exception 'A fully paid, confirmed track package is required'; end if;
 if not exists(select 1 from public.tuition_package_followups where package_booking_id=p_package and second_booking_id=p_booking)
 then raise exception 'Package session mismatch'; end if;
 select * into child from public.bookings where id=p_booking for update;
 if child.status='confirmed' then return child; end if;
 if child.status not in ('pending','fulfilling') or child.user_id is distinct from p_user or nullif(p_calendar,'') is null
 then raise exception 'The second session could not be confirmed'; end if;
 update public.bookings set status='confirmed',google_event_id=p_calendar,paid_eur=0,expires_at=null,updated_at=now()
 where id=child.id returning * into child;
 return child;
end $$;
revoke all on function public.reserve_tuition_followup(uuid,uuid,date,text) from public,anon,authenticated;
revoke all on function public.confirm_tuition_followup(uuid,uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.reserve_tuition_followup(uuid,uuid,date,text) to service_role;
grant execute on function public.confirm_tuition_followup(uuid,uuid,uuid,text) to service_role;
commit;
