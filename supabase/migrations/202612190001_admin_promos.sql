begin;
alter table public.merch_outbox add column template_version integer not null default 0;
alter table public.merch_outbox alter column template_version set default 1;
alter table public.merch_variants add column sale_price integer
  check (sale_price is null or (price is not null and sale_price >= 100 and sale_price < price));
alter table public.merch_products add column revision integer not null default 0;
alter table public.merch_variants add column revision integer not null default 0;
alter table public.merch_settings add column revision integer not null default 0;
alter table public.merch_orders add column revision integer not null default 0;

create table public.merch_promos (
  code text primary key check (code ~ '^[A-Z0-9-]{3,24}$'),
  kind text not null check (kind in ('percent','fixed','shipping')),
  value integer not null,
  minimum integer not null default 0 check (minimum between 0 and 100000000),
  expires_at timestamptz,
  maximum integer check (maximum between 1 and 1000000),
  active boolean not null default false,
  revision integer not null default 0,
  check ((kind='percent' and value between 1 and 100) or
         (kind='fixed' and value between 100 and 100000000) or
         (kind='shipping' and value=0))
);
create table public.merch_admin_audit (
  id bigint generated always as identity primary key,
  actor uuid not null,
  action text not null,
  target text not null,
  changes jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.merch_promos enable row level security;
alter table public.merch_admin_audit enable row level security;
revoke all on public.merch_promos,public.merch_admin_audit from public,anon,authenticated;
grant select,insert,update on public.merch_promos to service_role;
grant select,insert on public.merch_admin_audit to service_role;
grant usage on sequence public.merch_admin_audit_id_seq to service_role;

-- Keep the fulfilment constraints while replacing the old total equation.
do $$
declare constraint_name text;
begin
  select conname into strict constraint_name from pg_constraint
    where conrelid='public.merch_orders'::regclass and contype='c'
      and pg_get_constraintdef(oid) like '%total%subtotal%shipping%';
  execute format('alter table public.merch_orders drop constraint %I',constraint_name);
end $$;
alter table public.merch_orders
  add column promo_code text references public.merch_promos(code),
  add column discount integer not null default 0,
  add column promo_redeemed boolean not null default false,
  add constraint merch_order_discount_total check (
    discount >= 0 and discount <= subtotal+shipping and total=subtotal+shipping-discount
  );
create index merch_orders_promo on public.merch_orders(promo_code)
  where promo_code is not null;
drop trigger merch_check_drop on public.merch_orders;
drop function public.merch_drop_guard();

-- Quotes, reservations, late captures and admin updates share the inventory lock.
create function public.merch_promo_room(p_code text,p_exclude uuid default null)
returns boolean language sql set search_path=public as $$
  select p.maximum is null or p.maximum > (
    select count(*) from merch_orders o where o.promo_code=p.code
      and (o.status='reserved' or o.promo_redeemed)
      and o.id is distinct from p_exclude
  ) from merch_promos p where p.code=p_code;
$$;

create function public.merch_quote(p_items jsonb,p_code text default null)
returns jsonb language plpgsql set search_path=public as $$
declare
  line jsonb; variant record; promo merch_promos;
  lines jsonb := '[]'; subtotal integer := 0; shipping integer;
  discount integer := 0; held integer; qty integer;
begin
  perform merch_expire();
  select s.shipping into shipping from merch_settings s where s.id and s.enabled;
  if shipping is null then raise exception 'store_disabled'; end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 10 then
    raise exception 'invalid_items';
  end if;
  if (select count(distinct x->>'variant') from jsonb_array_elements(p_items) x) <> jsonb_array_length(p_items) then
    raise exception 'duplicate_variant';
  end if;
  for line in select * from jsonb_array_elements(p_items) loop
    qty := (line->>'quantity')::integer;
    if qty is null or qty not between 1 and 10 then raise exception 'invalid_quantity'; end if;
    select v.*,p.name into variant from merch_variants v join merch_products p on p.id=v.product_id
      where v.id=line->>'variant' and p.status='active';
    if not found or variant.price is null or variant.stock is null then raise exception 'unavailable'; end if;
    select coalesce(sum((item->>'quantity')::int),0) into held
      from merch_orders o cross join lateral jsonb_array_elements(o.items) item
      where o.status='reserved' and item->>'variant'=variant.id;
    if variant.stock-held < qty then raise exception 'out_of_stock'; end if;
    subtotal := subtotal+coalesce(variant.sale_price,variant.price)*qty;
    lines := lines || jsonb_build_array(jsonb_build_object(
      'variant',variant.id,'product',variant.product_id,'name',variant.name,
      'size',variant.size,'colour',variant.colour,'quantity',qty,
      'unit_price',coalesce(variant.sale_price,variant.price)
    ));
  end loop;
  if p_code is not null then
    select * into promo from merch_promos where code=p_code and active
      and (expires_at is null or expires_at > now());
    if not found or subtotal<promo.minimum or not merch_promo_room(p_code) then
      raise exception 'invalid_promo';
    end if;
    discount := case promo.kind
      when 'percent' then subtotal::bigint*promo.value/100
      when 'fixed' then least(subtotal,promo.value)
      else shipping
    end;
    if subtotal+shipping-discount<100 then raise exception 'invalid_promo'; end if;
  end if;
  return jsonb_build_object('items',lines,'subtotal',subtotal,'shipping',shipping,
    'discount',discount,'total',subtotal+shipping-discount);
end $$;

create function public.merch_reserve_discount(
  p_id uuid,p_token text,p_hash text,p_customer jsonb,p_items jsonb,p_rate text,p_code text
) returns jsonb language plpgsql set search_path=public as $$
declare existing merch_orders; quote jsonb; hits integer;
begin
  perform merch_expire();
  select * into existing from merch_orders where id=p_id;
  if found then
    if existing.token_hash<>p_token or existing.request_hash<>p_hash then raise exception 'request_conflict'; end if;
    return to_jsonb(existing);
  end if;
  insert into merch_rate_limits(key,bucket,count) values(p_rate,date_trunc('hour',now()),1)
  on conflict(key) do update set count=case when merch_rate_limits.bucket=excluded.bucket
    then merch_rate_limits.count+1 else 1 end,bucket=excluded.bucket returning count into hits;
  if hits>10 then raise exception 'rate_limited'; end if;
  quote := merch_quote(p_items,p_code);
  insert into merch_orders(id,token_hash,request_hash,customer,items,subtotal,shipping,total,promo_code,discount)
    values(p_id,p_token,p_hash,p_customer,quote->'items',(quote->>'subtotal')::int,
      (quote->>'shipping')::int,(quote->>'total')::int,p_code,(quote->>'discount')::int)
    returning * into existing;
  return to_jsonb(existing);
end $$;
create or replace function public.merch_reserve(p_id uuid,p_token text,p_hash text,p_customer jsonb,p_items jsonb,p_rate text)
returns jsonb language sql set search_path=public as $$
  select merch_reserve_discount(p_id,p_token,p_hash,p_customer,p_items,p_rate,null);
$$;

create or replace function public.merch_catalog() returns jsonb language plpgsql set search_path=public as $$
declare result jsonb;
begin
  perform merch_expire();
  select jsonb_build_object('shipping',s.shipping,'enabled',s.enabled,'promos',true,'products',
    (select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'slug',p.slug,'name',p.name,
      'description',p.description,'image',p.image,'status',p.status,'variants',
      (select coalesce(jsonb_agg(jsonb_build_object('id',v.id,'size',v.size,'colour',v.colour,
        'price',coalesce(v.sale_price,v.price),'regularPrice',v.price,'available',
        case when v.stock is null then null else greatest(0,v.stock-coalesce(
          (select sum((i->>'quantity')::int) from merch_orders o cross join lateral jsonb_array_elements(o.items) i
           where o.status='reserved' and i->>'variant'=v.id),0)) end) order by v.id),'[]')
        from merch_variants v where v.product_id=p.id)) order by p.id),'[]') from merch_products p))
    into result from merch_settings s where s.id;
  return result;
end $$;

revoke all on function public.merch_promo_room(text,uuid), public.merch_quote(jsonb,text),
  public.merch_reserve_discount(uuid,text,text,jsonb,jsonb,text,text) from public,anon,authenticated;
grant execute on function public.merch_promo_room(text,uuid), public.merch_quote(jsonb,text),
  public.merch_reserve_discount(uuid,text,text,jsonb,jsonb,text,text) to service_role;
create or replace function public.merch_confirm(p_razorpay text,p_payment text,p_amount integer,p_currency text) returns jsonb language plpgsql set search_path=public as $$
declare o merch_orders; line jsonb; available integer; can_fill boolean := true;
begin
 perform merch_expire();
 select * into o from merch_orders where razorpay_order_id=p_razorpay for update;
 if not found then raise exception 'unknown_order'; end if;
 if o.total<>p_amount or o.currency<>p_currency then raise exception 'payment_mismatch'; end if;
 if o.status in ('paid','paid_review','refunded') then
   if o.razorpay_payment_id<>p_payment then raise exception 'payment_conflict'; end if;
   return to_jsonb(o);
 end if;
 if o.promo_code is not null and not merch_promo_room(o.promo_code,o.id) then can_fill := false; end if;
 -- Expired orders compete with current reservations, never take their stock.
 for line in select * from jsonb_array_elements(o.items) loop
   select v.stock-coalesce((select sum((i->>'quantity')::int) from merch_orders r cross join lateral jsonb_array_elements(r.items) i where r.status='reserved' and r.id<>o.id and i->>'variant'=v.id),0) into available from merch_variants v where v.id=line->>'variant' for update;
   if available is null or available < (line->>'quantity')::int then can_fill := false; end if;
 end loop;
 if can_fill then
   for line in select * from jsonb_array_elements(o.items) loop
     update merch_variants set stock=stock-(line->>'quantity')::int where id=line->>'variant';
   end loop;
 end if;
 update merch_orders set status=case when can_fill then 'paid' else 'paid_review' end, razorpay_payment_id=p_payment,paid_at=now(),promo_redeemed=can_fill and o.promo_code is not null where id=o.id returning * into o;
 insert into merch_outbox(order_id,audience,payload)
 select o.id,audience,jsonb_build_object('number',o.number,'status',o.status,'items',o.items,'customer',o.customer,'shipping',o.shipping,'discount',o.discount,'promoCode',o.promo_code,'total',o.total)
 from unnest(array['owner','customer']) audience on conflict do nothing;
 return to_jsonb(o);
end $$;

create function public.merch_admin_write(p_actor uuid,p_kind text,p_target text,p_revision integer,p_data jsonb)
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
      revision=revision+1 where id=p_target::uuid returning jsonb_build_object('fulfilment',fulfilment) into next_state;
  else raise exception 'invalid_admin_action';
  end case;
  if next_state is null then raise exception 'admin_conflict'; end if;
  insert into merch_admin_audit(actor,action,target,changes)
    values(p_actor,p_kind,p_target,jsonb_build_object('before',previous,'after',next_state));
end $$;
revoke all on function public.merch_admin_write(uuid,text,text,integer,jsonb) from public,anon,authenticated;
grant execute on function public.merch_admin_write(uuid,text,text,integer,jsonb) to service_role;
commit;
