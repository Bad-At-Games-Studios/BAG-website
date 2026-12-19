begin;
alter table public.merch_outbox
 drop constraint merch_outbox_order_id_audience_key,
 add column event text not null default 'capture' check(event in ('capture','shipped','refunded')),
 add unique(order_id,audience,event);

create function public.merch_fulfilment_email() returns trigger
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
 'courier',new.courier,'tracking',new.tracking,'refund_reference',new.refund_reference))
 on conflict do nothing;
 return new;
end $$;
revoke all on function public.merch_fulfilment_email() from public,anon,authenticated;
create trigger merch_fulfilment after update of status,fulfilment on public.merch_orders
 for each row execute function public.merch_fulfilment_email();
create table public.merch_captures(
 payment_id text primary key, provider_order text not null,
 queued_at timestamptz not null default now(),
 last_attempt timestamptz
);
alter table public.merch_captures enable row level security;
revoke all on public.merch_captures from public,anon,authenticated;
grant select,insert,update,delete on public.merch_captures to service_role;

-- Restrict the first drop even if another SKU is accidentally activated.
create function public.merch_drop_guard() returns trigger language plpgsql set search_path=public as $$
begin
 if exists(select 1 from jsonb_array_elements(new.items) item where item->>'product'='cap') then
   raise exception 'cap unavailable';
 end if;
 return new;
end $$;
revoke all on function public.merch_drop_guard() from public,anon,authenticated;
create trigger merch_check_drop before insert on public.merch_orders for each row execute function public.merch_drop_guard();
commit;
