-- Proveedores y sus cotizaciones.
--
-- Dirección registra a los proveedores y los precios que cotizan por
-- producto; el panel compara las cotizaciones de un mismo producto y marca
-- la más barata. No hay órdenes de compra todavía. Solo Dirección ve y
-- edita: las zonas piden insumos a Dirección con los vales.

create table public.proveedores (
  id bigint generated always as identity primary key,
  nombre text not null unique check (btrim(nombre) <> ''),
  contacto text not null default '',
  telefono text not null default '',
  correo text not null default '',
  -- Tiempo de entrega habitual; cada cotización puede dar el suyo
  entrega_horas integer check (entrega_horas >= 0),
  -- Calificación de Dirección, de 0 a 5
  calificacion numeric(2, 1) check (calificacion between 0 and 5),
  notas text not null default '',
  activo boolean not null default true,
  creado_en timestamptz not null default now()
);

comment on table public.proveedores is 'Catálogo de proveedores. Solo Dirección.';

create table public.cotizaciones (
  id bigint generated always as identity primary key,
  proveedor_id bigint not null references public.proveedores (id) on delete cascade,
  -- Nombre del producto cotizado; las cotizaciones con el mismo nombre se comparan
  producto text not null check (btrim(producto) <> ''),
  -- Presentación cotizada, p. ej. 'caja c/50'
  presentacion text not null default '',
  -- Unidad de compra, p. ej. 'caja'
  unidad text not null default 'pza' check (btrim(unidad) <> ''),
  -- Precio unitario en MXN sin IVA
  precio numeric(12, 2) not null check (precio >= 0),
  -- null = el tiempo habitual del proveedor
  entrega_horas integer check (entrega_horas >= 0),
  fecha date not null default (now() at time zone 'America/Mexico_City')::date,
  notas text not null default '',
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

comment on table public.cotizaciones is 'Precio que un proveedor cotiza por un producto. Solo Dirección.';

create index cotizaciones_proveedor_idx on public.cotizaciones (proveedor_id);
create index cotizaciones_producto_idx on public.cotizaciones (lower(producto));

create trigger al_editar_cotizacion
  before update on public.cotizaciones
  for each row execute function public.tocar_actualizado_en();

-- Permisos ------------------------------------------------------------------

alter table public.proveedores enable row level security;
alter table public.cotizaciones enable row level security;

revoke all on public.proveedores, public.cotizaciones from anon;
grant select, insert, update, delete on public.proveedores, public.cotizaciones to authenticated;

create policy "Solo Dirección usa proveedores"
  on public.proveedores for all
  to authenticated
  using (public.es_direccion())
  with check (public.es_direccion());

create policy "Solo Dirección usa cotizaciones"
  on public.cotizaciones for all
  to authenticated
  using (public.es_direccion())
  with check (public.es_direccion());
