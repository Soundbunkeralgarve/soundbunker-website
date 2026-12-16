create table public.sb_partner_applications (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique,
  source text not null default 'application' check (source in ('application','prospect')),
  status text not null default 'submitted' check (status in ('prospect','submitted','review','approved','paused','declined')),
  business_name text not null check (char_length(business_name) between 1 and 150),
  contact_name text not null default '' check (char_length(contact_name) <= 120),
  email text not null default '' check (char_length(email) <= 200),
  phone text not null default '' check (char_length(phone) <= 50),
  website text not null default '' check (char_length(website) <= 400),
  kind text not null check (kind in ('Company','Freelancer','Distributor','Other')),
  categories text[] not null check (cardinality(categories) between 1 and 12),
  region text not null check (char_length(region) between 1 and 180),
  rates text not null default '' check (char_length(rates) <= 1200),
  availability text not null default '' check (char_length(availability) <= 600),
  description text not null default '' check (char_length(description) <= 1800),
  insurance text not null default 'Not provided' check (insurance in ('Yes','No','Not applicable','Not provided')),
  language text not null default 'en' check (language in ('en','pt')),
  admin_notes text not null default '' check (char_length(admin_notes) <= 3000),
  agreed_rates text not null default '' check (char_length(agreed_rates) <= 1200),
  agreed_availability text not null default '' check (char_length(agreed_availability) <= 600),
  consent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (source <> 'application' or (status <> 'prospect' and consent_at is not null and length(email) > 0 and length(contact_name) > 0))
);
alter table public.sb_partner_applications enable row level security;
revoke all on table public.sb_partner_applications from public, anon, authenticated;
grant select, insert, update on table public.sb_partner_applications to service_role;
create index sb_partner_applications_status_idx on public.sb_partner_applications(status, updated_at desc);
comment on table public.sb_partner_applications is 'Private subcontractor intake and prospect review. Server-side admin access only. Approval is internal; no public publication, contract or work assignment.';
