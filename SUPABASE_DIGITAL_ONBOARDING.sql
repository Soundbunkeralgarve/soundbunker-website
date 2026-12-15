-- Private SoundBunker website onboarding. No client-side database grants.
create table if not exists public.sb_digital_projects (
 id uuid primary key default gen_random_uuid(),
 invite_email text not null check (invite_email=lower(trim(invite_email)) and length(invite_email)<=254),
 owner_user_id uuid references auth.users(id) on delete set null,
 claimed_at timestamptz,
 business_name text not null check (length(business_name) between 1 and 150),
 language text not null default 'pt' check(language in ('pt','en')),
 status text not null default 'draft' check(status in ('draft','submitted','review','approved','closed')),
 brief jsonb not null default '{}'::jsonb check(jsonb_typeof(brief)='object' and octet_length(brief::text)<=100000),
 revision integer not null default 1,
 dropbox_path text,
 uploads_enabled boolean not null default false,
 created_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 submitted_at timestamptz
);
create index if not exists sb_digital_projects_owner_idx on public.sb_digital_projects(owner_user_id);
create index if not exists sb_digital_projects_invite_idx on public.sb_digital_projects(invite_email) where owner_user_id is null and claimed_at is null;
create unique index if not exists sb_digital_project_folder_unique on public.sb_digital_projects(dropbox_path) where dropbox_path is not null;
create table if not exists public.sb_digital_uploads(
 id uuid primary key default gen_random_uuid(),
 project_id uuid not null references public.sb_digital_projects(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 category text not null check(category in ('brand','photos','videos','menus','documents','other')),
 original_name text not null check(length(original_name) between 1 and 180),
 stored_name text not null check(length(stored_name) between 1 and 225),
 expected_size bigint not null check(expected_size between 1 and 524288000),
 received_size bigint not null default 0 check(received_size>=0 and received_size<=expected_size),
 state text not null default 'starting' check(state in ('starting','open','busy','complete','failed')),
 dropbox_session_id text,
 dropbox_file_id text,
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '2 hours',
 completed_at timestamptz
);
create index if not exists sb_digital_uploads_project_idx on public.sb_digital_uploads(project_id);
-- Atomic per-project storage and file-count reservation, including files in flight.
create function public.sb_digital_upload_quota() returns trigger
language plpgsql security invoker set search_path=public,pg_temp as $$
declare n bigint; total bigint;
begin
 perform 1 from public.sb_digital_projects where id=new.project_id and owner_user_id=new.user_id and uploads_enabled and status in ('draft','submitted','review') for update;
 if not found then raise exception 'Uploads not authorised'; end if;
 select count(*),coalesce(sum(expected_size),0) into n,total from public.sb_digital_uploads
 where project_id=new.project_id and (state='complete' or (state in ('starting','open','busy') and expires_at>now()));
 if n>=100 or total+new.expected_size>3221225472 then raise exception 'Project upload quota exceeded'; end if;
 return new;
end $$;
revoke all on function public.sb_digital_upload_quota() from public,anon,authenticated;
grant execute on function public.sb_digital_upload_quota() to service_role;
create trigger sb_digital_upload_quota_trigger before insert on public.sb_digital_uploads for each row execute function public.sb_digital_upload_quota();
alter table public.sb_digital_projects enable row level security;
alter table public.sb_digital_uploads enable row level security;
revoke all on public.sb_digital_projects,public.sb_digital_uploads from public,anon,authenticated;
grant select,insert,update,delete on public.sb_digital_projects,public.sb_digital_uploads to service_role;
