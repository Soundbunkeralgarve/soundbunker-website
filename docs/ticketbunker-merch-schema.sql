begin;
create table public.tb_merch_products (
 id uuid primary key default gen_random_uuid(),
 organiser_profile_id uuid not null references public.sb_event_organisers(id),
 event_id uuid not null references public.sb_events(id),
 title text not null check(length(title) between 3 and 120),
 product_id integer not null check(product_id>0),
 currency text not null check(currency in ('eur','gbp')),
 price_cents integer not null check(price_cents between 100 and 100000),
 variant_ids integer[] not null check(cardinality(variant_ids) between 1 and 100),
 placements text[] not null check(cardinality(placements) between 1 and 2 and placements <@ array['front','back']::text[]),
 print_profile jsonb not null,
 revision integer not null default 1 check(revision>0),
 rights_confirmed_at timestamptz,
 status text not null default 'draft' check(status in ('draft','artwork_approved','archived')),
 mockup_task jsonb,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index tb_merch_products_owner on public.tb_merch_products(organiser_profile_id,event_id);
create table public.tb_merch_artworks (
 id uuid primary key default gen_random_uuid(),
 product_id uuid not null references public.tb_merch_products(id) on delete cascade,
 revision integer not null check(revision>0),
 placement text not null check(placement in ('front','back')),
 object_path text not null unique,
 print_path text,
 content_hash text,
 status text not null default 'uploading' check(status in ('uploading','checking','approved','needs_review','rejected','superseded')),
 evidence jsonb,
 created_at timestamptz not null default now()
);
create index tb_merch_artworks_product on public.tb_merch_artworks(product_id,revision);
create unique index tb_merch_artworks_active on public.tb_merch_artworks(product_id,revision,placement) where status<>'superseded';
-- Service-owned writes: clients cannot set approval, fees, supplier IDs or earnings.
alter table public.tb_merch_products enable row level security;
alter table public.tb_merch_artworks enable row level security;
revoke all on public.tb_merch_products, public.tb_merch_artworks from anon, authenticated;
grant all on public.tb_merch_products, public.tb_merch_artworks to service_role;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('ticket-bunker-merch','ticket-bunker-merch',false,26214400,array['image/png','image/jpeg']);
-- No client Storage policy: only scoped signed uploads issued by the service.
commit;
