-- Email the owner (via the notify-lead edge function and Resend) for every
-- booking, phone order and sell/trade-in enquiry, and again when Stripe
-- marks a booking or order as paid. Runs in the database, so it does not
-- depend on the customer's browser finishing a request.

create extension if not exists pg_net;

create table if not exists public.lead_notifications (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  source_table text not null check (source_table in ('bookings', 'orders', 'sell_inquiries')),
  record_id uuid not null,
  event text not null check (event in ('created', 'paid')),
  audience text not null check (audience in ('owner', 'customer')),
  recipient text,
  status text not null default 'sending' check (status in ('sending', 'sent', 'failed')),
  attempts integer not null default 1,
  resend_id text,
  detail text,
  unique (source_table, record_id, event, audience)
);

alter table public.lead_notifications enable row level security;

comment on table public.lead_notifications is
  'Delivery log for the notify-lead edge function (Resend). One row per record, event and audience, so nothing is emailed twice. status failed = not delivered yet (detail says why). RLS on with no policies: service role only.';

-- The Resend API key lives in Vault (name 'resend_api_key'), shared with the
-- Ledger app's account. Only the service role (the edge function) can read it.
-- A RESEND_API_KEY edge function secret, if set, takes priority.
create or replace function public.notify_lead_resend_key()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select decrypted_secret from vault.decrypted_secrets
  where name = 'resend_api_key'
  order by created_at desc
  limit 1
$$;

revoke all on function public.notify_lead_resend_key() from public, anon, authenticated;
grant execute on function public.notify_lead_resend_key() to service_role;

create or replace function public.notify_lead()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  evt text := case when tg_op = 'INSERT' then 'created' else 'paid' end;
begin
  -- Only table, id and event are sent; the function re-reads the row itself.
  perform net.http_post(
    url := 'https://hqjnhwkkqctuymvzzszy.supabase.co/functions/v1/notify-lead',
    body := jsonb_build_object('table', tg_table_name, 'id', new.id, 'event', evt),
    headers := '{"Content-Type": "application/json"}'::jsonb,
    timeout_milliseconds := 15000
  );
  return new;
exception when others then
  -- Never block a customer's booking because the email couldn't be queued.
  raise warning 'notify_lead: could not queue % % %: %', tg_table_name, new.id, evt, sqlerrm;
  return new;
end;
$$;

revoke all on function public.notify_lead() from public, anon, authenticated;

drop trigger if exists notify_lead_created on public.bookings;
drop trigger if exists notify_lead_created on public.orders;
drop trigger if exists notify_lead_created on public.sell_inquiries;
drop trigger if exists notify_lead_paid on public.bookings;
drop trigger if exists notify_lead_paid on public.orders;

create trigger notify_lead_created after insert on public.bookings
  for each row execute function public.notify_lead();
create trigger notify_lead_created after insert on public.orders
  for each row execute function public.notify_lead();
create trigger notify_lead_created after insert on public.sell_inquiries
  for each row execute function public.notify_lead();

create trigger notify_lead_paid after update of payment_status on public.bookings
  for each row when (new.payment_status = 'paid' and old.payment_status is distinct from 'paid')
  execute function public.notify_lead();
create trigger notify_lead_paid after update of payment_status on public.orders
  for each row when (new.payment_status = 'paid' and old.payment_status is distinct from 'paid')
  execute function public.notify_lead();
