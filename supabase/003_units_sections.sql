-- Unidades por sección (compra / recetario). No borra datos.
-- Las unidades existentes quedan disponibles en las dos secciones.
alter table public.units
  add column if not exists sections text[] not null default '{shopping,recipes}'
  constraint units_sections_check
    check (cardinality(sections) > 0 and sections <@ array['shopping', 'recipes']::text[]);