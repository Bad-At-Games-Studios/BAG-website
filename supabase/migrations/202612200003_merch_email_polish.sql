begin;

-- Snapshot how much of the verified discount applies to shipping at reservation.
-- Old orders keep NULL because their historical promo type is not recorded.
alter table public.merch_orders add column shipping_discount integer
  check (shipping_discount between 0 and least(shipping, discount));

create function public.merch_snapshot_shipping_discount() returns trigger
language plpgsql set search_path=public as $$
begin
  -- Reservation and promo edits already share the merch inventory lock.
  new.shipping_discount := case when exists (
    select 1 from merch_promos where code=new.promo_code and kind='shipping'
  ) then least(new.shipping, new.discount) else 0 end;
  return new;
end $$;
revoke all on function public.merch_snapshot_shipping_discount() from public,anon,authenticated;
create trigger merch_snapshot_shipping_discount
  before insert on public.merch_orders for each row
  execute function public.merch_snapshot_shipping_discount();

create function public.merch_email_shipping_snapshot() returns trigger
language plpgsql set search_path=public as $$
declare shipping_savings integer;
begin
  select shipping_discount into shipping_savings from merch_orders where id=new.order_id;
  new.payload := new.payload || jsonb_build_object('shipping_discount', shipping_savings);
  return new;
end $$;
revoke all on function public.merch_email_shipping_snapshot() from public,anon,authenticated;
create trigger merch_email_shipping_snapshot
  before insert on public.merch_outbox for each row
  when (new.template_version=3 and new.event='capture')
  execute function public.merch_email_shipping_snapshot();

alter table public.merch_outbox alter column template_version set default 3;
commit;
