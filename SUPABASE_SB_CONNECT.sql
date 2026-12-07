begin;
create table public.sb_connect_rooms (
 id uuid primary key default gen_random_uuid(),owner_user_id uuid not null references auth.users(id),
 title text not null check(char_length(title) between 1 and 120),
 project_id uuid references public.tuition_projects(id),host_user_id uuid not null references auth.users(id),host_epoch integer not null default 1,
 dropbox_path text not null unique,lyrics text not null default '' check(char_length(lyrics)<=30000),lyrics_version integer not null default 0,
 notes text not null default '' check(char_length(notes)<=30000),notes_version integer not null default 0,
 split_version integer not null default 0,closed boolean not null default false,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create table public.sb_connect_members (
 room_id uuid not null references public.sb_connect_rooms(id) on delete cascade,user_id uuid not null references auth.users(id),
 role text not null default 'producer' check(role in ('engineer','producer','singer','musician','songwriter')),
 can_send_audio boolean not null default true,can_send_midi boolean not null default false,
 can_edit_lyrics boolean not null default true,can_edit_notes boolean not null default true,
 can_upload boolean not null default true,can_download boolean not null default true,
 client_id uuid,channel integer check(channel between 1 and 8),last_seen_at timestamptz,
 joined_at timestamptz not null default now(),primary key(room_id,user_id),unique(room_id,channel)
);
create index sb_connect_members_user on public.sb_connect_members(user_id,room_id);
create table public.sb_connect_invites (
 id uuid primary key default gen_random_uuid(),room_id uuid not null references public.sb_connect_rooms(id) on delete cascade,
 code_hash text not null unique,role text not null check(role in ('engineer','producer','singer','musician','songwriter')),
 created_by uuid not null references auth.users(id),expires_at timestamptz not null default now()+interval '7 days',
 used_by uuid references auth.users(id),used_at timestamptz,created_at timestamptz not null default now()
);
create table public.sb_connect_signals (
 id bigint generated always as identity primary key,room_id uuid not null references public.sb_connect_rooms(id) on delete cascade,
 sender_id uuid not null references auth.users(id),recipient_id uuid not null references auth.users(id),
 sender_client uuid not null,recipient_client uuid not null,body jsonb not null,created_at timestamptz not null default now()
);
create index sb_connect_signals_delivery on public.sb_connect_signals(room_id,recipient_id,recipient_client,id);
create index sb_connect_signals_expiry on public.sb_connect_signals(created_at);
create table public.sb_connect_uploads (
 id uuid primary key default gen_random_uuid(),room_id uuid not null references public.sb_connect_rooms(id) on delete cascade,
 user_id uuid not null references auth.users(id),name text not null,category text not null,
 dropbox_path text not null unique,dropbox_session text not null,expected_size bigint not null check(expected_size between 1 and 2147483648),
 uploaded_size bigint not null default 0,status text not null default 'uploading' check(status in ('uploading','ready')),
 busy_until timestamptz,created_at timestamptz not null default now(),finished_at timestamptz,
 check(uploaded_size>=0 and uploaded_size<=expected_size)
);
create index sb_connect_uploads_room on public.sb_connect_uploads(room_id,created_at desc);
create table public.sb_connect_splits (
 room_id uuid not null references public.sb_connect_rooms(id) on delete cascade,version integer not null,
 title text not null,contributors jsonb not null,content_hash text not null,created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(),primary key(room_id,version)
);
create table public.sb_connect_split_approvals (
 room_id uuid not null,version integer not null,user_id uuid not null references auth.users(id),
 legal_name text not null check(char_length(legal_name) between 1 and 150),content_hash text not null,
 approved_at timestamptz not null default now(),primary key(room_id,version,user_id),
 foreign key(room_id,version) references public.sb_connect_splits(room_id,version)
);
create or replace function public.sb_connect_create_room(p_room uuid,p_owner uuid,p_title text,p_path text)
returns public.sb_connect_rooms language plpgsql security invoker set search_path=public as $$
declare r public.sb_connect_rooms;
begin
 if p_path<>'/SoundBunker Connect/'||p_room::text then raise exception 'Invalid room folder';end if;
 insert into public.sb_connect_rooms(id,owner_user_id,host_user_id,title,dropbox_path) values(p_room,p_owner,p_owner,p_title,p_path) returning * into r;
 insert into public.sb_connect_members(room_id,user_id,role) values(p_room,p_owner,'engineer');
 return r;
end $$;
create or replace function public.sb_connect_join_invite(p_hash text,p_user uuid)
returns uuid language plpgsql security invoker set search_path=public as $$
declare inv public.sb_connect_invites;count_members integer;
begin
 select * into inv from public.sb_connect_invites where code_hash=p_hash for update;
 if not found or inv.expires_at<=now() or (inv.used_by is not null and inv.used_by<>p_user) then raise exception 'Invitation is expired or already used';end if;
 perform 1 from public.sb_connect_rooms where id=inv.room_id and not closed for update;
 if not found then raise exception 'Session room is closed';end if;
 if exists(select 1 from public.sb_connect_members where room_id=inv.room_id and user_id=p_user) then return inv.room_id;end if;
 select count(*) into count_members from public.sb_connect_members where room_id=inv.room_id;
 if count_members>=6 then raise exception 'This room already has six people';end if;
 insert into public.sb_connect_members(room_id,user_id,role) values(inv.room_id,p_user,inv.role);
 update public.sb_connect_invites set used_by=p_user,used_at=now() where id=inv.id;
 return inv.room_id;
end $$;
create or replace function public.sb_connect_switch_host(p_room uuid,p_actor uuid,p_target uuid,p_epoch integer)
returns public.sb_connect_rooms language plpgsql security invoker set search_path=public as $$
declare r public.sb_connect_rooms;
begin
 select * into r from public.sb_connect_rooms where id=p_room for update;
 if not found or r.closed or r.owner_user_id<>p_actor then raise exception 'Only the room owner can approve an engineer change';end if;
 if r.host_epoch<>p_epoch then raise exception 'The engineer has already changed. Refresh this room';end if;
 if not exists(select 1 from public.sb_connect_members where room_id=p_room and user_id=p_target) then raise exception 'Choose someone in this room';end if;
 update public.sb_connect_rooms set host_user_id=p_target,host_epoch=host_epoch+1,updated_at=now() where id=p_room returning * into r;
 return r;
end $$;
create or replace function public.sb_connect_save_splits(p_room uuid,p_actor uuid,p_version integer,p_title text,p_contributors jsonb,p_hash text)
returns public.sb_connect_splits language plpgsql security invoker set search_path=public as $$
declare r public.sb_connect_rooms;s public.sb_connect_splits;c jsonb;seen uuid[]='{}';comp integer=0;master integer=0;uid uuid;
begin
 select * into r from public.sb_connect_rooms where id=p_room for update;
 if not found or r.closed or not exists(select 1 from public.sb_connect_members where room_id=p_room and user_id=p_actor) then raise exception 'Room access required';end if;
 if r.split_version<>p_version then raise exception 'A newer split proposal exists. Reload before saving';end if;
 if jsonb_typeof(p_contributors)<>'array' or jsonb_array_length(p_contributors)<1 or jsonb_array_length(p_contributors)>6 then raise exception 'Choose one to six contributors';end if;
 for c in select * from jsonb_array_elements(p_contributors) loop
  uid:=(c->>'user_id')::uuid;
  if uid=any(seen) or not exists(select 1 from public.sb_connect_members where room_id=p_room and user_id=uid) then raise exception 'Contributors must be unique room members';end if;
  seen:=array_append(seen,uid);
  if (c->>'composition_bps') !~ '^\d{1,5}$' or (c->>'master_bps') !~ '^\d{1,5}$' then raise exception 'Invalid percentages';end if;
  comp:=comp+(c->>'composition_bps')::integer;master:=master+(c->>'master_bps')::integer;
 end loop;
 if comp<>10000 or master<>10000 then raise exception 'Composition and master totals must each be 100 percent';end if;
 insert into public.sb_connect_splits(room_id,version,title,contributors,content_hash,created_by) values(p_room,p_version+1,p_title,p_contributors,p_hash,p_actor) returning * into s;
 update public.sb_connect_rooms set split_version=s.version,updated_at=now() where id=p_room;
 return s;
end $$;
create or replace function public.sb_connect_approve_split(p_room uuid,p_actor uuid,p_version integer,p_hash text,p_name text)
returns public.sb_connect_split_approvals language plpgsql security invoker set search_path=public as $$
declare s public.sb_connect_splits;r public.sb_connect_rooms;a public.sb_connect_split_approvals;
begin
 select * into r from public.sb_connect_rooms where id=p_room for update;
 if not found or r.closed or r.split_version<>p_version then raise exception 'This proposal changed. Read the latest version before approving';end if;
 select * into s from public.sb_connect_splits where room_id=p_room and version=p_version;
 if s.content_hash<>p_hash or not exists(select 1 from jsonb_array_elements(s.contributors) c where c->>'user_id'=p_actor::text) then raise exception 'Only a named contributor can approve the current proposal';end if;
 if char_length(trim(p_name)) not between 1 and 150 then raise exception 'Enter your legal name';end if;
 insert into public.sb_connect_split_approvals(room_id,version,user_id,legal_name,content_hash) values(p_room,p_version,p_actor,trim(p_name),p_hash)
 on conflict(room_id,version,user_id) do update set legal_name=excluded.legal_name returning * into a;
 return a;
end $$;
-- Private service endpoints check verified account identity and room membership.
alter table public.sb_connect_rooms enable row level security;
alter table public.sb_connect_members enable row level security;
alter table public.sb_connect_invites enable row level security;
alter table public.sb_connect_signals enable row level security;
alter table public.sb_connect_uploads enable row level security;
alter table public.sb_connect_splits enable row level security;
alter table public.sb_connect_split_approvals enable row level security;
revoke all on public.sb_connect_rooms,public.sb_connect_members,public.sb_connect_invites,public.sb_connect_signals,public.sb_connect_uploads,public.sb_connect_splits,public.sb_connect_split_approvals from public,anon,authenticated;
grant select,insert,update,delete on public.sb_connect_rooms,public.sb_connect_members,public.sb_connect_invites,public.sb_connect_signals,public.sb_connect_uploads,public.sb_connect_splits,public.sb_connect_split_approvals to service_role;
grant usage,select on sequence public.sb_connect_signals_id_seq to service_role;
revoke all on function public.sb_connect_create_room(uuid,uuid,text,text),public.sb_connect_join_invite(text,uuid),public.sb_connect_switch_host(uuid,uuid,uuid,integer),public.sb_connect_save_splits(uuid,uuid,integer,text,jsonb,text),public.sb_connect_approve_split(uuid,uuid,integer,text,text) from public,anon,authenticated;
grant execute on function public.sb_connect_create_room(uuid,uuid,text,text),public.sb_connect_join_invite(text,uuid),public.sb_connect_switch_host(uuid,uuid,uuid,integer),public.sb_connect_save_splits(uuid,uuid,integer,text,jsonb,text),public.sb_connect_approve_split(uuid,uuid,integer,text,text) to service_role;
commit;
