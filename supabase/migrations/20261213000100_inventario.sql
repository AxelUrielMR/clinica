-- Inventario de insumos.
--
-- Cada producto es del almacén general (zona_slug null) o de una zona.
-- Dirección ve y administra todo; una cuenta de zona, solo los productos de
-- su zona, y no puede moverlos a otra ni al almacén general. El estado
-- (OK / bajo / crítico) no se guarda: se calcula con existencia y mínimo.

create sequence public.productos_codigo_seq;

create table public.productos (
  id bigint generated always as identity primary key,
  -- Código interno, p. ej. 'INV-0014'; si no se manda, el siguiente
  codigo text not null unique
    default 'INV-' || lpad(nextval('public.productos_codigo_seq')::text, 4, '0')
    check (btrim(codigo) <> ''),
  nombre text not null check (btrim(nombre) <> ''),
  categoria text not null
    check (categoria in ('Medicamento', 'Medicamento controlado', 'Material')),
  existencia integer not null default 0 check (existencia >= 0),
  minimo integer not null default 0 check (minimo >= 0),
  -- Unidad en plural abreviada: cajas, pzas, frascos…
  unidad text not null default 'pzas' check (btrim(unidad) <> ''),
  -- null = almacén general
  zona_slug text references public.zonas (slug) on update cascade on delete restrict,
  -- Costo de compra en MXN; null = sin capturar
  costo numeric(12, 2) check (costo >= 0),
  -- Precio de venta en MXN sin IVA; null = sin capturar
  precio numeric(12, 2) check (precio >= 0),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

alter sequence public.productos_codigo_seq owned by public.productos.codigo;

comment on table public.productos is 'Inventario de insumos: almacén general (sin zona) o de una zona.';
comment on column public.productos.zona_slug is 'Zona del producto; vacía = almacén general.';

create index productos_zona_slug_idx on public.productos (zona_slug);

create trigger al_editar_producto
  before update on public.productos
  for each row execute function public.tocar_actualizado_en();

-- Permisos ------------------------------------------------------------------
-- puede_ver_zona(null) solo es cierto para Dirección: el almacén general es
-- suyo. En update, `with check` impide mover un producto fuera de la zona.

alter table public.productos enable row level security;

create policy "Dirección lee todo el inventario; cada zona, el suyo"
  on public.productos for select
  to authenticated
  using (public.puede_ver_zona(zona_slug));

create policy "Se registran productos en la zona propia (Dirección, en cualquiera)"
  on public.productos for insert
  to authenticated
  with check (public.puede_ver_zona(zona_slug));

create policy "Se editan productos de la zona propia sin moverlos a otra"
  on public.productos for update
  to authenticated
  using (public.puede_ver_zona(zona_slug))
  with check (public.puede_ver_zona(zona_slug));

create policy "Se eliminan productos de la zona propia"
  on public.productos for delete
  to authenticated
  using (public.puede_ver_zona(zona_slug));

revoke all on public.productos from anon;
grant select, insert, update, delete on public.productos to authenticated;
grant usage on sequence public.productos_codigo_seq to authenticated;

-- Consultas -----------------------------------------------------------------

-- Productos visibles por debajo del mínimo, del más urgente al menos urgente.
-- security invoker: pasa por la RLS de productos.
create function public.productos_bajo_minimo()
returns setof public.productos
language sql
stable
set search_path = ''
as $$
  select *
  from public.productos
  where existencia < minimo
  order by existencia::numeric / minimo, nombre;
$$;

-- Nombres de todo el inventario, para sugerir al llenar un vale: una zona
-- pide material del almacén general aunque no pueda ver sus existencias.
create function public.nombres_insumos()
returns table (nombre text)
language sql
stable
security definer
set search_path = ''
as $$
  select distinct p.nombre
  from public.productos p
  where public.tiene_acceso()
  order by p.nombre;
$$;

revoke execute on function public.productos_bajo_minimo(), public.nombres_insumos()
from public, anon;
grant execute on function public.productos_bajo_minimo(), public.nombres_insumos()
to authenticated;
