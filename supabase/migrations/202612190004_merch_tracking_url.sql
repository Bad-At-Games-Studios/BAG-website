begin;
alter table public.merch_orders add column tracking_url text
  check (tracking_url is null or (length(tracking_url)<=512 and tracking_url ~* '^https://[a-z0-9.-]+(:[0-9]{1,5})?([/?#][^[:space:]]*)?$'));

create or replace function public.merch_fulfilment_email() returns trigger
language plpgsql set search_path=public as $$
declare kind text;
begin
 if new.status='refunded' and old.status<>'refunded' then
   if old.status not in ('paid','paid_review') or nullif(trim(new.refund_reference),'') is null then
     raise exception 'Verify refund and record reference first';
   end if;
   kind:='refunded';
 elsif new.fulfilment='Shipped' and old.fulfilment<>'Shipped' then
   if new.status<>'paid' or nullif(trim(new.courier),'') is null or nullif(trim(new.tracking),'') is null then
     raise exception 'Verify payment, courier and tracking first';
   end if;
   kind:='shipped';
 else return new;
 end if;
 insert into merch_outbox(order_id,audience,event,payload)
 values(new.id,'customer',kind,jsonb_build_object('number',new.number,'customer',jsonb_build_object('email',new.customer->>'email'),
 'courier',new.courier,'tracking',new.tracking,'refund_reference',new.refund_reference)
   || case when kind='shipped' and new.tracking_url is not null then jsonb_build_object('tracking_url',new.tracking_url) else '{}'::jsonb end)
 on conflict do nothing;
 return new;
end $$;

create or replace function public.merch_admin_write(p_actor uuid,p_kind text,p_target text,p_revision integer,p_data jsonb)
returns void language plpgsql set search_path=public as $$
declare previous jsonb; next_state jsonb; held integer; old_status text;
begin
  perform merch_expire();
  case p_kind
  when 'product' then
    select to_jsonb(p) into previous from merch_products p where id=p_target and revision=p_revision;
    update merch_products p set name=p_data->>'name', description=p_data->>'description',
      status=p_data->>'status',revision=revision+1
      where id=p_target and revision=p_revision returning to_jsonb(p) into next_state;
  when 'variant' then
    select coalesce(sum((item->>'quantity')::integer),0) into held
      from merch_orders o cross join lateral jsonb_array_elements(o.items) item
      where o.status='reserved' and item->>'variant'=p_target;
    if (p_data->>'stock')::integer<held then raise exception 'stock_reserved'; end if;
    if p_revision is null then
      insert into merch_variants(id,product_id,size,colour,stock,price,sale_price)
        values(p_target,p_data->>'product',p_data->>'size','White',(p_data->>'stock')::int,
          (p_data->>'price')::int,(p_data->>'sale')::int)
        on conflict do nothing returning to_jsonb(merch_variants) into next_state;
    else
      select to_jsonb(v) into previous from merch_variants v where id=p_target;
      update merch_variants v set stock=(p_data->>'stock')::int,price=(p_data->>'price')::int,
        sale_price=(p_data->>'sale')::int,revision=revision+1
        where id=p_target and revision=p_revision
          and stock is not distinct from (p_data->>'expectedStock')::int returning to_jsonb(v) into next_state;
    end if;
  when 'settings' then
    select to_jsonb(s) into previous from merch_settings s where id;
    update merch_settings s set shipping=(p_data->>'shipping')::int,enabled=(p_data->>'enabled')::boolean,
      revision=revision+1 where id and revision=p_revision returning to_jsonb(s) into next_state;
  when 'promo' then
    select to_jsonb(p) into previous from merch_promos p where code=p_target;
    if (p_data->>'maximum')::int < (select count(*) from merch_orders where promo_code=p_target
      and (status='reserved' or promo_redeemed)) then raise exception 'promo_already_reserved'; end if;
    if p_revision is null then
      insert into merch_promos(code,kind,value,minimum,expires_at,maximum,active)
      values(p_target,p_data->>'kind',(p_data->>'value')::int,(p_data->>'minimum')::int,
        (p_data->>'expiry')::timestamptz,(p_data->>'maximum')::int,(p_data->>'active')::boolean)
      on conflict do nothing returning to_jsonb(merch_promos) into next_state;
    else
      update merch_promos p set kind=p_data->>'kind',value=(p_data->>'value')::int,
        minimum=(p_data->>'minimum')::int,expires_at=(p_data->>'expiry')::timestamptz,
        maximum=(p_data->>'maximum')::int,active=(p_data->>'active')::boolean,revision=revision+1
        where code=p_target and revision=p_revision returning to_jsonb(p) into next_state;
    end if;
  when 'fulfilment' then
    select fulfilment into old_status from merch_orders where id=p_target::uuid and status='paid' and revision=p_revision;
    if not found or not (
      (old_status='Pending' and p_data->>'status' in ('Pending','Packed','Shipped')) or
      (old_status='Packed' and p_data->>'status' in ('Packed','Shipped')) or
      (old_status='Shipped' and p_data->>'status' in ('Shipped','Delivered'))
    ) then raise exception 'fulfilment_conflict'; end if;
    previous := jsonb_build_object('fulfilment',old_status);
    update merch_orders set fulfilment=p_data->>'status',courier=p_data->>'courier',tracking=p_data->>'tracking',
      tracking_url=case when p_data ? 'trackingUrl' then nullif(p_data->>'trackingUrl','') else tracking_url end,
      revision=revision+1 where id=p_target::uuid returning jsonb_build_object('fulfilment',fulfilment,'tracking_set',coalesce(tracking,'')<>'','tracking_url_set',tracking_url is not null) into next_state;
  else raise exception 'invalid_admin_action';
  end case;
  if next_state is null then raise exception 'admin_conflict'; end if;
  insert into merch_admin_audit(actor,action,target,changes)
    values(p_actor,p_kind,p_target,jsonb_build_object('before',previous,'after',next_state));
end $$;

commit;
