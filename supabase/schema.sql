-- Hestia: esquema completo. Ejecutar después de reset.sql en el SQL Editor.
begin;

create table public.users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  name    text not null,
  height  numeric(3,2) check (height between 0.50 and 2.50),
  target  numeric(5,2) check (target > 0)
);

create table public.weight_record (
  record_id bigint generated always as identity primary key,
  user_id   uuid not null default auth.uid() references public.users on delete cascade,
  date      date not null,
  weight    numeric(5,2) not null check (weight > 0),
  imc       numeric(5,2),
  waist     numeric(5,1),
  thigh     numeric(5,1),
  chest     numeric(5,1),
  arm       numeric(5,1)
);
create index on public.weight_record (user_id, date desc);

create table public.category_types (
  id        bigint generated always as identity primary key,
  section   text not null check (section in ('shopping', 'recipes')),
  name      text not null check (btrim(name) <> ''),
  is_system boolean not null default false
);
create unique index on public.category_types (section, lower(name));

create table public.categories (
  id      bigint generated always as identity primary key,
  type_id bigint not null references public.category_types on delete restrict,
  name    text not null check (btrim(name) <> '')
);
create unique index on public.categories (type_id, lower(name));

create table public.units (
  id       bigint generated always as identity primary key,
  name     text not null check (btrim(name) <> ''),
  sections text[] not null default '{shopping,recipes}'
    constraint units_sections_check
    check (cardinality(sections) > 0 and sections <@ array['shopping', 'recipes']::text[])
);
create unique index on public.units (lower(name));

create table public.difficulties (
  id         bigint generated always as identity primary key,
  name       text not null check (btrim(name) <> ''),
  sort_order int not null default 0
);
create unique index on public.difficulties (lower(name));

create table public.shopping_items (
  id       bigint generated always as identity primary key,
  name     text not null check (btrim(name) <> ''),
  quantity numeric(8,2) check (quantity > 0),
  unit_id  bigint references public.units on delete restrict,
  note     text,
  bought   boolean not null default false
);

create table public.shopping_item_categories (
  item_id     bigint references public.shopping_items on delete cascade,
  category_id bigint references public.categories on delete restrict,
  primary key (item_id, category_id)
);

create table public.recipes (
  id            bigint generated always as identity primary key,
  title         text not null check (btrim(title) <> ''),
  image_url     text check (image_url ~* '^https?://'),
  difficulty_id bigint references public.difficulties on delete restrict,
  servings      int check (servings > 0),
  minutes       int check (minutes > 0),
  steps         text not null default '',
  notes         text not null default ''
);

create table public.recipe_ingredients (
  id        bigint generated always as identity primary key,
  recipe_id bigint not null references public.recipes on delete cascade,
  position  int not null,
  quantity  numeric(8,2) check (quantity > 0),
  unit_id   bigint references public.units on delete restrict,
  name      text not null check (btrim(name) <> '')
);

create table public.recipe_categories (
  recipe_id   bigint references public.recipes on delete cascade,
  category_id bigint references public.categories on delete restrict,
  primary key (recipe_id, category_id)
);

create table public.keep_alive (id int primary key);
insert into public.keep_alive values (1);

-- Auditoría
create function public.set_audit() returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.created_at := now();
    new.created_by := auth.uid();
  else
    new.created_at := old.created_at;
    -- se admite null para que funcione el borrado de una cuenta
    if new.created_by is not null then new.created_by := old.created_by; end if;
  end if;
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['users','weight_record','category_types','categories','units',
    'difficulties','shopping_items','recipes'] loop
    execute format('alter table public.%I
      add created_at timestamptz not null default now(),
      add created_by uuid references public.users on delete set null,
      add updated_at timestamptz not null default now(),
      add updated_by uuid references public.users on delete set null', t);
    execute format('create trigger audit before insert or update on public.%I
      for each row execute function public.set_audit()', t);
  end loop;
end $$;

-- Tipos protegidos y coherencia entre secciones
create function public.guard_category_type() returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then new.is_system := false; end if;
    return new;
  end if;
  if tg_op = 'DELETE' then
    if old.is_system then raise exception 'Este tipo está protegido'; end if;
    return old;
  end if;
  if new.section <> old.section then raise exception 'No se puede cambiar la sección'; end if;
  new.is_system := old.is_system;
  return new;
end $$;
create trigger guard before insert or update or delete on public.category_types
  for each row execute function public.guard_category_type();

create function public.guard_category() returns trigger language plpgsql as $$
begin
  if new.type_id <> old.type_id then raise exception 'No se puede cambiar el tipo'; end if;
  return new;
end $$;
create trigger guard before update on public.categories
  for each row execute function public.guard_category();

create function public.check_category_section() returns trigger
language plpgsql set search_path = public as $$
begin
  if not exists (select 1 from categories c join category_types t on t.id = c.type_id
                 where c.id = new.category_id and t.section = tg_argv[0]) then
    raise exception 'La categoría no pertenece a esta sección';
  end if;
  return new;
end $$;
create trigger section_check before insert or update on public.shopping_item_categories
  for each row execute function public.check_category_section('shopping');
create trigger section_check before insert or update on public.recipe_categories
  for each row execute function public.check_category_section('recipes');

-- Alta rápida y «añadir ingrediente»: sin duplicados
create function public.add_shopping_item(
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

create function public.save_shopping_item(
  p_id bigint, p_name text, p_quantity numeric, p_unit_id bigint, p_note text,
  p_category_ids bigint[]
) returns void language plpgsql security invoker set search_path = public as $$
begin
  update shopping_items
  set name = btrim(p_name), quantity = p_quantity, unit_id = p_unit_id, note = p_note
  where id = p_id;
  delete from shopping_item_categories where item_id = p_id;
  insert into shopping_item_categories select p_id, unnest(p_category_ids);
end $$;

create function public.save_recipe(
  p_id bigint, p_recipe jsonb, p_ingredients jsonb, p_category_ids bigint[]
) returns bigint language plpgsql security invoker set search_path = public as $$
declare r recipes := jsonb_populate_record(null::recipes, p_recipe); v_id bigint := p_id;
begin
  if v_id is null then
    insert into recipes (title, image_url, difficulty_id, servings, minutes, steps, notes)
    values (r.title, r.image_url, r.difficulty_id, r.servings, r.minutes,
            coalesce(r.steps, ''), coalesce(r.notes, ''))
    returning id into v_id;
  else
    update recipes set title = r.title, image_url = r.image_url,
      difficulty_id = r.difficulty_id, servings = r.servings, minutes = r.minutes,
      steps = coalesce(r.steps, ''), notes = coalesce(r.notes, '')
    where id = v_id;
    delete from recipe_ingredients where recipe_id = v_id;
    delete from recipe_categories where recipe_id = v_id;
  end if;

  insert into recipe_ingredients (recipe_id, position, quantity, unit_id, name)
  select v_id, i.ord, (i.x->>'quantity')::numeric, (i.x->>'unit_id')::bigint, i.x->>'name'
  from jsonb_array_elements(p_ingredients) with ordinality as i(x, ord);
  insert into recipe_categories select v_id, unnest(p_category_ids);
  return v_id;
end $$;

-- Perfil automático, también para las cuentas existentes
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.users (user_id, name)
  values (new.id, coalesce(nullif(new.raw_user_meta_data ->> 'name', ''),
                           split_part(new.email, '@', 1)))
  on conflict (user_id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

insert into public.users (user_id, name)
select id, coalesce(nullif(raw_user_meta_data ->> 'name', ''), split_part(email, '@', 1))
from auth.users;

-- Permisos y RLS
revoke all on all tables in schema public from anon, authenticated;
grant select on public.keep_alive to anon;
grant select, update on public.users to authenticated;
grant select, insert, update, delete on public.weight_record to authenticated;
revoke execute on all functions in schema public from public, anon;
grant execute on function public.add_shopping_item, public.save_shopping_item,
  public.save_recipe to authenticated;

alter table public.users enable row level security;
alter table public.weight_record enable row level security;
alter table public.keep_alive enable row level security;
create policy "ver el propio" on public.users for select to authenticated
  using (user_id = (select auth.uid()));
create policy "editar el propio" on public.users for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "solo los propios" on public.weight_record for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "lectura pública" on public.keep_alive for select to anon using (true);

do $$
declare t text;
begin
  foreach t in array array['category_types','categories','units','difficulties',
    'shopping_items','shopping_item_categories','recipes','recipe_ingredients',
    'recipe_categories'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "autenticados" on public.%I for all to authenticated
      using (true) with check (true)', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- Datos iniciales
with t as (
  insert into public.category_types (section, name, is_system)
  values ('shopping', 'Establecimiento', true), ('recipes', 'Tipo de plato', true)
  returning id, section
)
insert into public.categories (type_id, name)
select t.id, v.name from t join (values
  ('shopping', 'Súper'), ('shopping', 'Chinos'), ('shopping', 'Farmacia'),
  ('recipes', 'Postre'), ('recipes', 'Pasta'), ('recipes', 'Salteado')
) v(section, name) using (section);

insert into public.units (name) values ('ud'), ('g'), ('kg'), ('ml'), ('l');
insert into public.difficulties (name, sort_order)
values ('Fácil', 1), ('Media', 2), ('Difícil', 3);

alter publication supabase_realtime
  add table public.shopping_items, public.shopping_item_categories;

commit;