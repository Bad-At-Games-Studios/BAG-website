begin;
alter table public.merch_products
  drop constraint merch_products_status_check,
  add constraint merch_products_status_check
    check (status in ('coming_soon', 'active', 'sold_out', 'hidden'));
commit;
