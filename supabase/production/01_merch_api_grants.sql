-- Run after all six schema migrations in bag-merch-production.
begin;

grant usage on schema public to service_role;

alter table public.merch_products enable row level security;
alter table public.merch_variants enable row level security;
alter table public.merch_settings enable row level security;
alter table public.merch_orders enable row level security;
alter table public.merch_outbox enable row level security;
alter table public.merch_rate_limits enable row level security;
alter table public.merch_captures enable row level security;
alter table public.merch_promos enable row level security;
alter table public.merch_admin_audit enable row level security;

-- Browser clients sign in via Auth and use the application API. There are
-- no browser-role policies or grants on the commerce tables.
revoke all on table public.merch_products, public.merch_variants,
  public.merch_settings, public.merch_orders, public.merch_outbox,
  public.merch_rate_limits, public.merch_captures, public.merch_promos,
  public.merch_admin_audit from public, anon, authenticated, service_role;

grant select, update on public.merch_products, public.merch_settings to service_role;
grant select, insert, update on public.merch_variants, public.merch_orders,
  public.merch_outbox, public.merch_promos to service_role;
grant select, insert, update, delete on public.merch_rate_limits, public.merch_captures
  to service_role;
grant select, insert on public.merch_admin_audit to service_role;

revoke all on sequence public.merch_orders_number_seq, public.merch_outbox_id_seq,
  public.merch_admin_audit_id_seq from public, anon, authenticated, service_role;
grant usage on sequence public.merch_orders_number_seq, public.merch_outbox_id_seq,
  public.merch_admin_audit_id_seq to service_role;

revoke all on function public.merch_expire(), public.merch_catalog(),
  public.merch_reserve(uuid,text,text,jsonb,jsonb,text), public.merch_claim_payment(uuid),
  public.merch_release(uuid), public.merch_confirm(text,text,integer,text),
  public.merch_claim_email(), public.merch_promo_room(text,uuid), public.merch_quote(jsonb,text),
  public.merch_reserve_discount(uuid,text,text,jsonb,jsonb,text,text),
  public.merch_admin_write(uuid,text,text,integer,jsonb), public.merch_fulfilment_email()
  from public, anon, authenticated, service_role;
grant execute on function public.merch_expire(), public.merch_catalog(),
  public.merch_reserve(uuid,text,text,jsonb,jsonb,text), public.merch_claim_payment(uuid),
  public.merch_release(uuid), public.merch_confirm(text,text,integer,text),
  public.merch_claim_email(), public.merch_promo_room(text,uuid), public.merch_quote(jsonb,text),
  public.merch_reserve_discount(uuid,text,text,jsonb,jsonb,text,text),
  public.merch_admin_write(uuid,text,text,integer,jsonb) to service_role;

notify pgrst, 'reload schema';
commit;
