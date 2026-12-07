begin;
alter table public.sb_connect_members add column voice_channel text not null default 'studio' check(voice_channel in ('studio','writers','ideas'));
alter table public.sb_connect_rooms add column lyrics_state text,add column recording boolean not null default false,add column recording_started_at timestamptz;
create table public.sb_connect_sources (
 id uuid primary key default gen_random_uuid(),room_id uuid not null,user_id uuid not null,
 client_id uuid,name text not null check(char_length(name) between 1 and 80),kind text not null default 'performance' check(kind in ('performance','studio')),
 channels integer not null default 2 check(channels in (1,2)),sample_rate integer not null default 48000 check(sample_rate=48000),channel integer check(channel between 1 and 8),created_at timestamptz not null default now(),
 foreign key(room_id,user_id) references public.sb_connect_members(room_id,user_id) on delete cascade,
 unique(room_id,channel),check((kind='performance' and channel is not null) or (kind='studio' and channel is null))
);
create unique index sb_connect_one_studio_source on public.sb_connect_sources(room_id) where kind='studio';
create index sb_connect_sources_owner on public.sb_connect_sources(user_id,room_id);
create or replace function public.sb_connect_create_source(p_room uuid,p_user uuid,p_client uuid,p_name text,p_kind text)
returns public.sb_connect_sources language plpgsql security invoker set search_path=public as $$
declare r public.sb_connect_rooms;m public.sb_connect_members;s public.sb_connect_sources;slot integer;
begin
 select * into r from public.sb_connect_rooms where id=p_room for update;
 if not found or r.closed then raise exception 'Room closed';end if;
 select * into m from public.sb_connect_members where room_id=p_room and user_id=p_user;
 if not found or m.client_id is distinct from p_client or (not m.can_send_audio and r.owner_user_id<>p_user) then raise exception 'Audio permission and current device required';end if;
 if p_kind not in ('performance','studio') then raise exception 'Invalid source kind';end if;
 if p_kind='studio' then
  if r.host_user_id<>p_user then raise exception 'Only the engineer sends the studio cue';end if;
  delete from public.sb_connect_sources where room_id=p_room and kind='studio' and user_id<>p_user;
 else
  select n into slot from generate_series(1,8) n where not exists(select 1 from public.sb_connect_sources where room_id=p_room and channel=n) order by n limit 1;
  if slot is null then raise exception 'All eight incoming channels are in use';end if;
 end if;
 insert into public.sb_connect_sources(room_id,user_id,client_id,name,kind,channel) values(p_room,p_user,p_client,trim(p_name),p_kind,slot) returning * into s;
 return s;
end $$;
create or replace function public.sb_connect_reset_recording() returns trigger language plpgsql security invoker set search_path=public as $$
begin
 if new.host_epoch<>old.host_epoch or new.closed then new.recording=false;new.recording_started_at=null;end if;return new;
end $$;
create trigger sb_connect_engineer_resets_take before update of host_epoch,closed on public.sb_connect_rooms for each row execute function public.sb_connect_reset_recording();
alter table public.sb_connect_sources enable row level security;
revoke all on public.sb_connect_sources from public,anon,authenticated;
grant select,insert,update,delete on public.sb_connect_sources to service_role;
revoke all on function public.sb_connect_create_source(uuid,uuid,uuid,text,text),public.sb_connect_reset_recording() from public,anon,authenticated;
grant execute on function public.sb_connect_create_source(uuid,uuid,uuid,text,text) to service_role;
commit;
