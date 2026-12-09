-- Ticket Bunker merch payouts. Adds two tables to a database that already has the
-- merch tables from docs/ticketbunker-merch-schema.sql. Safe to run more than once.
-- Check first that neither exists yet:
--   select table_name from information_schema.tables where table_name in ('tb_merch_payouts','tb_merch_payout_batches');
begin;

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

do $$ declare t text; begin
 foreach t in array array['tb_merch_payout_batches','tb_merch_payouts'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from anon, authenticated',t);
  execute format('grant all on public.%I to service_role',t);
 end loop;
end $$;
commit;
