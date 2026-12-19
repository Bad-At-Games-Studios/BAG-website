-- One-time initialization in bag-merch-production, after API grants.
begin;
lock table public.merch_settings, public.merch_orders, public.merch_products,
  public.merch_variants, public.merch_promos in share row exclusive mode;

do $$
begin
  if not exists (select 1 from public.merch_settings where id and not enabled and shipping is null)
    or exists (select 1 from public.merch_orders)
    or exists (select 1 from public.merch_promos)
    or exists (select 1 from public.merch_variants where price is not null or stock is not null)
    or (select count(*) from public.merch_products where id in ('tee','cap')) <> 2
  then raise exception 'Expected a fresh merch database with checkout disabled'; end if;
end $$;

update public.merch_settings set shipping=14900 where id;
update public.merch_products set status='active' where id='tee';
update public.merch_products
set status='coming_soon', description='The signature Bad At Games cap in white.'
where id='cap';

insert into public.merch_variants(id, product_id, size, colour, price, stock)
values
  ('tee-S', 'tee', 'S', 'White', 99900, 2),
  ('tee-M', 'tee', 'M', 'White', 99900, 0),
  ('tee-L', 'tee', 'L', 'White', 99900, 0),
  ('tee-XL', 'tee', 'XL', 'White', 99900, 3),
  ('tee-2XL', 'tee', '2XL', 'White', 99900, 1),
  ('cap-ONE', 'cap', 'One size', 'White', 49900, 0)
on conflict (id) do update set price=excluded.price, stock=excluded.stock;

commit;

select enabled, shipping from public.merch_settings;
select p.status, v.id, v.colour, v.size, v.price, v.stock
from public.merch_products p join public.merch_variants v on v.product_id=p.id
order by v.product_id, array_position(array['S','M','L','XL','2XL','One size'], v.size);
