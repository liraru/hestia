-- Solo para una base de datos creada con el schema.sql anterior. No borra datos.
create or replace function public.add_shopping_item(
  p_name text, p_quantity numeric default null, p_unit_id bigint default null,
  p_category_ids bigint[] default '{}'
) returns bigint language plpgsql security invoker set search_path = public as $$
declare v_id bigint; v_bought boolean;
begin
  select id, bought into v_id, v_bought from shopping_items
  where lower(name) = lower(btrim(p_name))
    and (bought or (p_quantity is null and p_unit_id is null)
         or unit_id is not distinct from p_unit_id)
  order by bought limit 1;

  if v_id is null then
    insert into shopping_items (name, quantity, unit_id)
    values (btrim(p_name), p_quantity, p_unit_id) returning id into v_id;
  elsif v_bought then
    update shopping_items set bought = false, quantity = p_quantity, unit_id = p_unit_id
    where id = v_id;
  elsif p_quantity is not null then
    update shopping_items set quantity = coalesce(quantity, 0) + p_quantity where id = v_id;
  end if;

  insert into shopping_item_categories
  select v_id, unnest(p_category_ids) on conflict do nothing;
  return v_id;
end $$;
