-- Run once through the Supabase SQL editor. Existing website tables are untouched.
begin;
create table public.merch_products (
 id text primary key, slug text unique not null, name text not null, description text not null,
 image text not null, status text not null default 'coming_soon' check(status in ('coming_soon','active','sold_out'))
);
create table public.merch_variants (
 id text primary key, product_id text not null references public.merch_products(id),
 size text not null, colour text not null, price integer check(price > 0),
 stock integer check(stock >= 0), unique(product_id,size,colour)
);
create table public.merch_settings (
 id boolean primary key default true check(id), shipping integer check(shipping >= 0), enabled boolean not null default false
);
insert into public.merch_settings(id) values(true);
create table public.merch_orders (
 id uuid primary key, number bigint generated always as identity unique,
 token_hash text not null, request_hash text not null, customer jsonb not null,
 items jsonb not null, subtotal integer not null check(subtotal > 0), shipping integer not null check(shipping >= 0),
 total integer not null check(total = subtotal + shipping), currency text not null default 'INR' check(currency = 'INR'),
 status text not null default 'reserved' check(status in ('reserved','expired','paid','paid_review','refunded')),
 razorpay_order_id text unique, razorpay_payment_id text unique,
 created_at timestamptz not null default now(), expires_at timestamptz not null default now() + interval '15 minutes',
 paid_at timestamptz, last_checked_at timestamptz, fulfilment text not null default 'Pending' check(fulfilment in ('Pending','Packed','Shipped','Delivered','Cancelled','Refunded')),
 courier text, tracking text, refund_reference text,
 check(fulfilment <> 'Shipped' or (tracking is not null and courier is not null))
);
create index merch_orders_reservations on public.merch_orders(expires_at) where status = 'reserved';
create table public.merch_outbox (
 id bigint generated always as identity primary key, order_id uuid not null references public.merch_orders(id),
 audience text not null check(audience in ('owner','customer')), payload jsonb not null, created_at timestamptz not null default now(),
 sent_at timestamptz, lease_until timestamptz, attempts integer not null default 0,
 unique(order_id,audience)
);
create table public.merch_rate_limits (key text primary key, bucket timestamptz not null, count integer not null);
-- No browser or customer database access, including authenticated users.
-- Owner uses the Supabase dashboard (MFA); server uses service_role only.
alter table public.merch_products enable row level security;
alter table public.merch_variants enable row level security;
alter table public.merch_settings enable row level security;
alter table public.merch_orders enable row level security;
alter table public.merch_outbox enable row level security;
alter table public.merch_rate_limits enable row level security;
revoke all on public.merch_products, public.merch_variants, public.merch_settings, public.merch_orders, public.merch_outbox, public.merch_rate_limits from anon, authenticated;
grant all on public.merch_products, public.merch_variants, public.merch_settings, public.merch_orders, public.merch_outbox, public.merch_rate_limits to service_role;
grant usage, select on sequence public.merch_orders_number_seq, public.merch_outbox_id_seq to service_role;
insert into public.merch_products values
 ('tee','oversized-t-shirt','Bad At Games Oversized T-Shirt','White · 240 GSM heavyweight · Oversized fit','/merch-tee.svg','coming_soon'),
 ('cap','cap','Bad At Games Cap','The studio essential.','/merch-cap.svg','sold_out');
insert into public.merch_variants(id, product_id, size, colour)
 select 'tee-' || size, 'tee', size, 'White' from unnest(array['S','M','XL','2XL']) size;

-- A single transaction-scoped lock serializes the tiny store's inventory operations.
-- Availability = physical stock minus unexpired reservations. Paid orders decrement stock once.
create function public.merch_expire() returns void language plpgsql set search_path = public as $$
begin
 perform pg_advisory_xact_lock(762601);
 update merch_orders set status='expired' where status='reserved' and expires_at <= now();
 delete from merch_rate_limits where bucket < now() - interval '1 day';
end $$;
create function public.merch_catalog() returns jsonb language plpgsql set search_path = public as $$
declare result jsonb;
begin
 perform merch_expire();
 select jsonb_build_object('shipping',s.shipping,'enabled',s.enabled,'products',
 (select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'slug',p.slug,'name',p.name,'description',p.description,'image',p.image,'status',p.status,'variants',
 (select coalesce(jsonb_agg(jsonb_build_object('id',v.id,'size',v.size,'colour',v.colour,'price',v.price,'available',
 case when v.stock is null then null else greatest(0,v.stock-coalesce((select sum((i->>'quantity')::int) from merch_orders o cross join lateral jsonb_array_elements(o.items) i where o.status='reserved' and i->>'variant'=v.id),0)) end) order by v.id),'[]') from merch_variants v where v.product_id=p.id)) order by p.id),'[]') from merch_products p)) into result from merch_settings s where id;
 return result;
end $$;
create function public.merch_reserve(p_id uuid,p_token text,p_hash text,p_customer jsonb,p_items jsonb,p_rate text) returns jsonb language plpgsql set search_path = public as $$
declare existing merch_orders; v merch_variants; item jsonb; lines jsonb := '[]'; sub integer := 0; fee integer; qty integer; held integer; hits integer;
begin
 perform merch_expire();
 select * into existing from merch_orders where id=p_id;
 if found then
   if existing.token_hash <> p_token or existing.request_hash <> p_hash then raise exception 'request_conflict'; end if;
   return to_jsonb(existing);
 end if;
 if not exists(select 1 from merch_settings where id and enabled and shipping is not null) then raise exception 'store_disabled'; end if;
 insert into merch_rate_limits(key,bucket,count) values(p_rate,date_trunc('hour',now()),1)
 on conflict(key) do update set count=case when merch_rate_limits.bucket=excluded.bucket then merch_rate_limits.count+1 else 1 end,bucket=excluded.bucket returning count into hits;
 if hits > 10 then raise exception 'rate_limited'; end if;
 if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 10 then raise exception 'invalid_items'; end if;
 if (select count(distinct x->>'variant') from jsonb_array_elements(p_items) x) <> jsonb_array_length(p_items) then raise exception 'duplicate_variant'; end if;
 for item in select * from jsonb_array_elements(p_items) loop
   qty := (item->>'quantity')::integer;
   if qty is null or qty not between 1 and 10 then raise exception 'invalid_quantity'; end if;
   select mv.* into v from merch_variants mv join merch_products mp on mp.id=mv.product_id where mv.id=item->>'variant' and mp.status='active' for update of mv;
   if not found or v.price is null or v.stock is null then raise exception 'unavailable'; end if;
   select coalesce(sum((i->>'quantity')::integer),0) into held from merch_orders o cross join lateral jsonb_array_elements(o.items) i where o.status='reserved' and i->>'variant'=v.id;
   if v.stock-held < qty then raise exception 'out_of_stock'; end if;
   lines := lines || jsonb_build_array(jsonb_build_object('variant',v.id,'product',v.product_id,'name',(select name from merch_products where id=v.product_id),'size',v.size,'colour',v.colour,'quantity',qty,'unit_price',v.price));
   sub := sub + v.price*qty;
 end loop;
 select shipping into fee from merch_settings where id;
 insert into merch_orders(id,token_hash,request_hash,customer,items,subtotal,shipping,total) values(p_id,p_token,p_hash,p_customer,lines,sub,fee,sub+fee) returning * into existing;
 return to_jsonb(existing);
end $$;
-- Claim before the external API call. An ambiguous network error is reconciled manually,
-- never retried as a second Razorpay order on the same internal order.
create function public.merch_claim_payment(p_id uuid) returns boolean language plpgsql set search_path=public as $$
begin
 perform pg_advisory_xact_lock(762601);
 update merch_orders set razorpay_order_id='creating:' || id where id=p_id and status='reserved' and expires_at>now() and razorpay_order_id is null;
 return found;
end $$;
create function public.merch_release(p_id uuid) returns void language plpgsql set search_path=public as $$
begin
 perform pg_advisory_xact_lock(762601);
 update merch_orders set status='expired' where id=p_id and status='reserved' and razorpay_order_id is null;
end $$;
create function public.merch_confirm(p_razorpay text,p_payment text,p_amount integer,p_currency text) returns jsonb language plpgsql set search_path=public as $$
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
 update merch_orders set status=case when can_fill then 'paid' else 'paid_review' end, razorpay_payment_id=p_payment,paid_at=now() where id=o.id returning * into o;
 insert into merch_outbox(order_id,audience,payload)
 select o.id,audience,jsonb_build_object('number',o.number,'status',o.status,'items',o.items,'customer',o.customer,'shipping',o.shipping,'total',o.total)
 from unnest(array['owner','customer']) audience on conflict do nothing;
 return to_jsonb(o);
end $$;
create function public.merch_claim_email() returns setof public.merch_outbox language sql set search_path=public as $$
 update merch_outbox set lease_until=now()+interval '5 minutes',attempts=attempts+1 where id in
 (select id from merch_outbox where sent_at is null and (lease_until is null or lease_until<now()) and attempts<12 and created_at>now()-interval '23 hours' order by id for update skip locked limit 2) returning *;
$$;
-- All functions are service-only, including helper routines (default PUBLIC execute is unsafe).
revoke all on function public.merch_expire(),public.merch_catalog(),public.merch_reserve(uuid,text,text,jsonb,jsonb,text),public.merch_claim_payment(uuid),public.merch_release(uuid),public.merch_confirm(text,text,integer,text),public.merch_claim_email() from public,anon,authenticated;
grant execute on function public.merch_expire(),public.merch_catalog(),public.merch_reserve(uuid,text,text,jsonb,jsonb,text),public.merch_claim_payment(uuid),public.merch_release(uuid),public.merch_confirm(text,text,integer,text),public.merch_claim_email() to service_role;
commit;
