begin;

alter table public.merch_settings add column serviceable_pins text[] not null default '{}'
  check (array_position(serviceable_pins, null) is null and (cardinality(serviceable_pins)=0
    or array_to_string(serviceable_pins, ',') ~ '^[1-9][0-9]{5}(,[1-9][0-9]{5})*$'));

create function public.merch_set_delivery_pins(p_actor uuid, p_revision integer, p_pins text[])
returns void language plpgsql set search_path=public as $$
declare previous_pins text[]; next_pins text[];
begin
  perform merch_expire();
  if p_pins is null or exists(select 1 from unnest(p_pins) as p(pin) where pin is null or pin !~ '^[1-9][0-9]{5}$')
    then raise exception 'invalid_delivery_pins'; end if;
  select serviceable_pins into previous_pins from merch_settings where id and revision=p_revision for update;
  if not found then raise exception 'admin_conflict'; end if;
  next_pins := array(select distinct pin from unnest(p_pins) as p(pin) order by pin);
  if previous_pins=next_pins then return; end if;
  update merch_settings set serviceable_pins=next_pins, revision=revision+1 where id;
  insert into merch_admin_audit(actor,action,target,changes)
    values(p_actor,'delivery_pins','store',jsonb_build_object('before',previous_pins,'after',next_pins));
end $$;

-- Check coverage under the same transaction lock used by reservations and admin edits.
create function public.merch_reserve_live(p_id uuid,p_token text,p_hash text,p_customer jsonb,p_items jsonb,p_rate text,p_code text)
returns jsonb language plpgsql set search_path=public as $$
declare pins text[];
begin
  perform merch_expire();
  select serviceable_pins into pins from merch_settings where id and enabled;
  if not found then raise exception 'store_disabled'; end if;
  if coalesce(p_customer->>'pin'=any(pins),false) is false then raise exception 'delivery_unavailable'; end if;
  return merch_reserve_discount(p_id,p_token,p_hash,p_customer,p_items,p_rate,p_code);
end $$;

create or replace function public.merch_correct_shipping(p_actor uuid, p_order uuid, p_revision integer, p_shipping jsonb)
returns void language plpgsql set search_path=public as $$
declare current_customer jsonb; shipping_patch jsonb; changed jsonb;
begin
  perform merch_expire();
  select o.customer into current_customer from merch_orders o
  where o.id=p_order and o.revision=p_revision and o.status='paid' and o.fulfilment in ('Pending','Packed')
  for update;
  if not found then raise exception 'shipping_conflict'; end if;

  select jsonb_object_agg(field, value) into shipping_patch from jsonb_each_text(p_shipping) as fields(field,value)
  where field in ('name','phone','address1','address2','city','state','pin','country');
  if shipping_patch ? 'pin' and shipping_patch->>'pin' is distinct from current_customer->>'pin' and not exists (
    select 1 from merch_settings where id and shipping_patch->>'pin'=any(serviceable_pins)
  ) then raise exception 'delivery_unavailable'; end if;
  select jsonb_agg(field order by field) into changed from jsonb_each_text(shipping_patch) as fields(field,value)
  where value is distinct from current_customer->>field;
  if changed is null then return; end if;

  update merch_orders set customer=current_customer || shipping_patch, revision=revision+1 where id=p_order;
  insert into merch_admin_audit(actor,action,target,changes)
    values(p_actor,'shipping',p_order::text,jsonb_build_object('changed_fields',changed));
end $$;

revoke all on function public.merch_set_delivery_pins(uuid,integer,text[]),
  public.merch_reserve_live(uuid,text,text,jsonb,jsonb,text,text) from public,anon,authenticated;
grant execute on function public.merch_set_delivery_pins(uuid,integer,text[]),
  public.merch_reserve_live(uuid,text,text,jsonb,jsonb,text,text) to service_role;
notify pgrst, 'reload schema';
commit;
