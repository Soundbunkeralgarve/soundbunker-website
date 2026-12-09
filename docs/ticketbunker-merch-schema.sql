-- Ticket Bunker organiser merchandise.
-- Applied to production on 8 December 2026. Payout tables were added later: apply
-- docs/ticketbunker-merch-payouts.sql to a database that already has the rest.
-- Before running on a new database, list the live objects first:
--   select table_name from information_schema.tables where table_name like 'tb_merch_%';
--   select id from storage.buckets where id='ticket-bunker-merch';
-- If any exist, stop and compare columns: "if not exists" skips a table that is already
-- there, so an older shape would be left as it is.
begin;

create table if not exists public.tb_merch_products (
 id uuid primary key default gen_random_uuid(),
 organiser_profile_id uuid not null references public.sb_event_organisers(id),
 event_id uuid not null references public.sb_events(id),
 title text not null check(length(title) between 3 and 120),
 product_id integer not null check(product_id>0),
 product_title text,
 currency text not null check(currency in ('eur','gbp')),
 price_cents integer not null check(price_cents between 100 and 100000),
 variant_ids integer[] not null check(cardinality(variant_ids) between 1 and 100),
 placements text[] not null check(cardinality(placements) between 1 and 2 and placements <@ array['front','back']::text[]),
 print_profile jsonb not null,
 -- revision: the design (product, sizes, colours, print sides). Artwork approval is tied to it.
 -- version: every save, used to stop two windows overwriting each other.
 revision integer not null default 1 check(revision>0),
 version integer not null default 1 check(version>0),
 rights_confirmed_at timestamptz,
 -- Who confirmed which rights statements, in which wording, and the name they typed.
 rights jsonb,
 status text not null default 'draft' check(status in ('draft','artwork_approved','archived')),
 sale_state text not null default 'off' check(sale_state in ('off','on','paused')),
 paused_reason text,
 paused_by uuid,
 idempotency_key text check(idempotency_key is null or length(idempotency_key) between 16 and 64),
 mockup_task jsonb,
 mockup_requested_at timestamptz,
 mockups jsonb not null default '[]'::jsonb,
 cost_check jsonb,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(organiser_profile_id,idempotency_key)
);
create index if not exists tb_merch_products_owner on public.tb_merch_products(organiser_profile_id,event_id);
create index if not exists tb_merch_products_event_sale on public.tb_merch_products(event_id) where sale_state='on';

create table if not exists public.tb_merch_artworks (
 id uuid primary key default gen_random_uuid(),
 product_id uuid not null references public.tb_merch_products(id) on delete cascade,
 revision integer not null check(revision>0),
 placement text not null check(placement in ('front','back')),
 object_path text not null unique,
 print_files jsonb not null default '[]'::jsonb,
 raw_hash text,
 content_hash text,
 status text not null default 'uploading' check(status in ('uploading','checking','approved','needs_review','rejected','superseded')),
 evidence jsonb,
 review_model text,
 review_policy text,
 check_started_at timestamptz,
 check_attempts integer not null default 0,
 appeal_note text,
 appealed_at timestamptz,
 decided_by uuid,
 decided_at timestamptz,
 decision_reason text,
 created_at timestamptz not null default now()
);
create index if not exists tb_merch_artworks_product on public.tb_merch_artworks(product_id,revision);
create unique index if not exists tb_merch_artworks_active on public.tb_merch_artworks(product_id,revision,placement) where status<>'superseded';
create index if not exists tb_merch_artworks_queue on public.tb_merch_artworks(created_at) where status='needs_review';

-- Every automatic and human decision on a design. Rows are never changed or removed.
create table if not exists public.tb_merch_reviews (
 id bigint generated always as identity primary key,
 artwork_id uuid not null references public.tb_merch_artworks(id) on delete cascade,
 product_id uuid not null,
 actor uuid,
 actor_role text not null check(actor_role in ('system','organiser','admin')),
 action text not null check(action in ('auto_check','recheck','appeal','approve','reject')),
 from_status text,
 to_status text not null,
 reason text,
 model text,
 policy text,
 created_at timestamptz not null default now()
);
create index if not exists tb_merch_reviews_artwork on public.tb_merch_reviews(artwork_id,created_at);

-- One merch service fee per organiser and event, however many products are added.
create table if not exists public.tb_merch_entitlements (
 id uuid primary key default gen_random_uuid(),
 organiser_profile_id uuid not null references public.sb_event_organisers(id),
 event_id uuid not null references public.sb_events(id),
 currency text not null check(currency in ('eur','gbp')),
 amount_cents integer not null check(amount_cents>0),
 policy text not null,
 tax_basis jsonb,
 status text not null default 'pending' check(status in ('pending','paid','refunded')),
 attempt integer not null default 1,
 stripe_session_id text unique,
 session_expires_at timestamptz,
 stripe_payment_intent text,
 paid_at timestamptz,
 created_at timestamptz not null default now(),
 unique(organiser_profile_id,event_id)
);

create table if not exists public.tb_merch_orders (
 id uuid primary key default gen_random_uuid(),
 external_id text not null unique check(external_id ~ '^[a-f0-9]{32}$'),
 request_id uuid not null unique,
 event_id uuid not null references public.sb_events(id),
 organiser_profile_id uuid not null references public.sb_event_organisers(id),
 buyer_user_id uuid,
 email text not null,
 name text not null,
 currency text not null check(currency in ('eur','gbp')),
 items jsonb not null,
 address jsonb not null,
 quote jsonb not null,
 retail_cents integer not null check(retail_cents>0),
 shipping_cents integer not null check(shipping_cents>=0),
 total_cents integer not null check(total_cents=retail_cents+shipping_cents),
 output_tax_cents integer not null check(output_tax_cents>=0),
 supplier_estimate_cents integer not null check(supplier_estimate_cents>0),
 status text not null default 'reserved' check(status in ('reserved','paid','supplier_draft','confirmed','in_production','partially_shipped','shipped','delivered','failed','cancelled','refunded')),
 hold_reason text,
 hold_by uuid,
 stripe_session_id text unique,
 stripe_payment_intent text,
 stripe_charge_id text unique,
 refunded_cents integer not null default 0,
 disputed boolean not null default false,
 paid_at timestamptz,
 supplier_requested_at timestamptz,
 supplier_order_id bigint unique,
 supplier_status text,
 supplier_costs jsonb,
 supplier_synced_at timestamptz,
 latest_delivery_date date,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists tb_merch_orders_event on public.tb_merch_orders(event_id,status);
create index if not exists tb_merch_orders_buyer on public.tb_merch_orders(buyer_user_id);
create index if not exists tb_merch_orders_email on public.tb_merch_orders(lower(email));
create index if not exists tb_merch_orders_open on public.tb_merch_orders(supplier_synced_at) where status in ('paid','supplier_draft','confirmed','in_production','partially_shipped','shipped');

-- Signed whole minor units: money in is positive, costs and refunds are negative.
create table if not exists public.tb_merch_ledger (
 id bigint generated always as identity primary key,
 order_id uuid not null references public.tb_merch_orders(id),
 organiser_profile_id uuid not null,
 event_id uuid not null,
 kind text not null check(kind in ('retail','shipping_collected','output_tax','supplier_cost','payment_fee','refund','output_tax_refund','supplier_refund','reprint_cost')),
 amount_cents integer not null,
 currency text not null check(currency in ('eur','gbp')),
 ref text not null default '',
 detail jsonb,
 created_at timestamptz not null default now(),
 unique(order_id,kind,ref)
);
create index if not exists tb_merch_ledger_event on public.tb_merch_ledger(event_id);

create table if not exists public.tb_merch_shipments (
 id uuid primary key default gen_random_uuid(),
 order_id uuid not null references public.tb_merch_orders(id),
 supplier_shipment_id text not null unique,
 carrier text,
 service text,
 tracking_number text,
 tracking_url text,
 items jsonb not null default '[]'::jsonb,
 shipped_at timestamptz,
 delivered_at timestamptz,
 created_at timestamptz not null default now()
);
create index if not exists tb_merch_shipments_order on public.tb_merch_shipments(order_id);

-- Durable work queue: supplier handoff, confirmation, status checks and emails.
-- dedupe_key makes a repeated payment or shipment event queue the same job once.
create table if not exists public.tb_merch_jobs (
 id uuid primary key default gen_random_uuid(),
 kind text not null check(kind in ('supplier_draft','supplier_confirm','supplier_cancel','sync','email','alert')),
 order_id uuid references public.tb_merch_orders(id),
 dedupe_key text not null unique,
 payload jsonb not null default '{}'::jsonb,
 status text not null default 'queued' check(status in ('queued','done','failed')),
 attempts integer not null default 0,
 run_after timestamptz not null default now(),
 lease_token uuid,
 lease_until timestamptz,
 last_error text,
 created_at timestamptz not null default now(),
 done_at timestamptz
);
create index if not exists tb_merch_jobs_due on public.tb_merch_jobs(run_after) where status='queued';

create table if not exists public.tb_merch_supplier_events (
 event_key text primary key,
 event_type text,
 received_at timestamptz not null default now()
);

-- Organiser profit payouts: one row per order, then one bank payout per batch.
create table if not exists public.tb_merch_payout_batches (
 id uuid primary key,
 recipient_account text not null,
 currency text not null check(currency in ('eur','gbp')),
 amount_cents integer not null check(amount_cents>0),
 status text not null default 'waiting' check(status in ('waiting','processing','paid','failed')),
 stripe_payout_id text unique,
 arrival_at timestamptz,
 message text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.tb_merch_payouts (
 order_id uuid primary key references public.tb_merch_orders(id),
 organiser_profile_id uuid not null,
 event_id uuid not null,
 currency text not null check(currency in ('eur','gbp')),
 amount_cents integer not null check(amount_cents>=0),
 reversed_cents integer not null default 0 check(reversed_cents>=0 and reversed_cents<=amount_cents),
 recipient_account text,
 stripe_charge_id text,
 funds_available_at timestamptz,
 status text not null default 'transferring' check(status in ('transferring','transferred','paid_out','nothing_due')),
 stripe_transfer_id text unique,
 batch_id uuid references public.tb_merch_payout_batches(id),
 transferred_at timestamptz,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check(status='nothing_due' or (amount_cents>0 and recipient_account is not null and stripe_charge_id is not null))
);
create index if not exists tb_merch_payouts_organiser on public.tb_merch_payouts(organiser_profile_id);
create index if not exists tb_merch_payouts_unbatched on public.tb_merch_payouts(recipient_account,currency) where status='transferred' and batch_id is null;

-- Hands each due job to exactly one worker. A worker that dies loses its lease
-- after p_seconds and the job is picked up again.
create or replace function public.tb_merch_claim_jobs(p_token uuid,p_limit integer default 10,p_seconds integer default 120)
returns setof public.tb_merch_jobs language sql security definer set search_path=public as $$
 update public.tb_merch_jobs j set lease_token=p_token,lease_until=now()+make_interval(secs=>p_seconds),attempts=j.attempts+1
 where j.id in (
  select id from public.tb_merch_jobs
  where status='queued' and run_after<=now() and (lease_until is null or lease_until<now())
  order by run_after limit greatest(1,least(p_limit,50)) for update skip locked)
 returning j.*;
$$;
revoke all on function public.tb_merch_claim_jobs(uuid,integer,integer) from public, anon, authenticated;
grant execute on function public.tb_merch_claim_jobs(uuid,integer,integer) to service_role;

-- Service-owned writes: browsers cannot set approval, fees, supplier IDs or earnings.
do $$ declare t text; begin
 foreach t in array array['tb_merch_products','tb_merch_artworks','tb_merch_reviews','tb_merch_entitlements','tb_merch_orders','tb_merch_ledger','tb_merch_shipments','tb_merch_jobs','tb_merch_supplier_events','tb_merch_payout_batches','tb_merch_payouts'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from anon, authenticated',t);
  execute format('grant all on public.%I to service_role',t);
 end loop;
end $$;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('ticket-bunker-merch','ticket-bunker-merch',false,26214400,array['image/png','image/jpeg'])
 on conflict (id) do nothing;
-- No client Storage policy: only scoped signed uploads issued by the service.
commit;
