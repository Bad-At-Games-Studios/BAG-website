begin;

create function public.merch_correct_shipping(p_actor uuid, p_order uuid, p_revision integer, p_shipping jsonb)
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
  select jsonb_agg(field order by field) into changed from jsonb_each_text(shipping_patch) as fields(field,value)
  where value is distinct from current_customer->>field;
  if changed is null then return; end if;

  update merch_orders set customer=current_customer || shipping_patch, revision=revision+1 where id=p_order;
  insert into merch_admin_audit(actor,action,target,changes)
    values(p_actor,'shipping',p_order::text,jsonb_build_object('changed_fields',changed));
end $$;

revoke all on function public.merch_correct_shipping(uuid,uuid,integer,jsonb) from public,anon,authenticated;
grant execute on function public.merch_correct_shipping(uuid,uuid,integer,jsonb) to service_role;
notify pgrst, 'reload schema';
commit;
