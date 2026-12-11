-- Vales de insumos.
--
-- Una zona llena el vale completo (datos, insumos, surtido y responsables) y
-- lo manda a Dirección, que lo autoriza o lo rechaza. Ya autorizado, la zona
-- confirma que recibió el material.
--
-- Desde la app solo se lee con RLS; toda escritura pasa por las funciones
-- crear_vale, resolver_vale y confirmar_recibido, que revisan permisos.

create type public.estado_vale as enum ('pendiente', 'autorizado', 'rechazado');

-- Vales ---------------------------------------------------------------------

create table public.vales (
  -- También es el folio que se muestra
  id bigint generated always as identity primary key,
  -- Área a surtir
  zona_slug text not null references public.zonas (slug) on update cascade on delete restrict,
  fecha date not null,
  hora time not null,
  solicitante text not null check (btrim(solicitante) <> ''),
  cama text not null default '',
  paciente text not null default '',
  quien_surte text not null default '',
  supervisor_guardia text not null default '',
  supervisor_farmacia text not null default '',
  observaciones text not null default '',
  estado public.estado_vale not null default 'pendiente',
  motivo_rechazo text,
  creado_por uuid references auth.users (id) on delete set null,
  creado_en timestamptz not null default now(),
  resuelto_por uuid references auth.users (id) on delete set null,
  resuelto_en timestamptz,
  recibido_por uuid references auth.users (id) on delete set null,
  recibido_en timestamptz,
  constraint recibido_solo_si_autorizado check (recibido_en is null or estado = 'autorizado')
);

comment on table public.vales is 'Vales de insumos que las zonas mandan a Dirección.';

create index vales_zona_slug_idx on public.vales (zona_slug);
create index vales_estado_idx on public.vales (estado);

-- Medicamentos y material de cada vale --------------------------------------

create table public.vale_items (
  id bigint generated always as identity primary key,
  vale_id bigint not null references public.vales (id) on delete cascade,
  orden smallint not null,
  nombre text not null check (btrim(nombre) <> ''),
  cantidad integer not null check (cantidad > 0),
  -- Cuánto se surtió; null = sin capturar
  surtido integer check (surtido >= 0),
  unique (vale_id, orden)
);

comment on table public.vale_items is 'Medicamentos y material pedidos en cada vale.';

-- Lectura -------------------------------------------------------------------

alter table public.vales enable row level security;
alter table public.vale_items enable row level security;

create policy "Dirección lee todos los vales; cada zona, los suyos"
  on public.vales for select
  to authenticated
  using (public.puede_ver_zona(zona_slug));

-- La subconsulta pasa por la política de vales.
create policy "Se leen los insumos de los vales que se pueden ver"
  on public.vale_items for select
  to authenticated
  using (exists (select 1 from public.vales v where v.id = vale_id));

-- Escritura -----------------------------------------------------------------

-- p_items: [{ "nombre": text, "cantidad": int, "surtido": int | null }, …]
create function public.crear_vale(
  p_zona text,
  p_fecha date,
  p_hora time,
  p_solicitante text,
  p_cama text,
  p_paciente text,
  p_quien_surte text,
  p_supervisor_guardia text,
  p_supervisor_farmacia text,
  p_observaciones text,
  p_items jsonb
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  nuevo_id bigint;
begin
  if not public.tiene_acceso() then
    raise exception 'Esta cuenta no tiene acceso.';
  end if;
  if not public.puede_ver_zona(p_zona) then
    raise exception 'Solo puedes pedir insumos para tu zona.';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Agrega al menos un medicamento o material.';
  end if;

  insert into public.vales (
    zona_slug, fecha, hora, solicitante, cama, paciente, quien_surte,
    supervisor_guardia, supervisor_farmacia, observaciones, creado_por
  )
  values (
    p_zona, p_fecha, p_hora, btrim(p_solicitante), btrim(coalesce(p_cama, '')),
    btrim(coalesce(p_paciente, '')), btrim(coalesce(p_quien_surte, '')),
    btrim(coalesce(p_supervisor_guardia, '')), btrim(coalesce(p_supervisor_farmacia, '')),
    btrim(coalesce(p_observaciones, '')), (select auth.uid())
  )
  returning id into nuevo_id;

  insert into public.vale_items (vale_id, orden, nombre, cantidad, surtido)
  select nuevo_id, i.orden, btrim(i.item ->> 'nombre'), (i.item ->> 'cantidad')::integer,
         (i.item ->> 'surtido')::integer
  from jsonb_array_elements(p_items) with ordinality as i (item, orden);

  return nuevo_id;
end;
$$;

-- Solo Dirección, y solo vales pendientes.
create function public.resolver_vale(p_id bigint, p_estado public.estado_vale, p_motivo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.es_direccion() then
    raise exception 'Solo Dirección puede autorizar o rechazar vales.';
  end if;
  if p_estado = 'pendiente' then
    raise exception 'Elige autorizar o rechazar.';
  end if;

  update public.vales
  set estado = p_estado,
      motivo_rechazo = case when p_estado = 'rechazado' then nullif(btrim(coalesce(p_motivo, '')), '') end,
      resuelto_por = (select auth.uid()),
      resuelto_en = now()
  where id = p_id and estado = 'pendiente';

  if not found then
    raise exception 'Este vale ya fue resuelto o no existe.';
  end if;
end;
$$;

-- La zona del vale (o Dirección) confirma que el material llegó.
create function public.confirmar_recibido(p_id bigint, p_supervisor_guardia text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.vales
  set recibido_en = now(),
      recibido_por = (select auth.uid()),
      supervisor_guardia = coalesce(nullif(btrim(coalesce(p_supervisor_guardia, '')), ''), supervisor_guardia)
  where id = p_id
    and estado = 'autorizado'
    and recibido_en is null
    and public.puede_ver_zona(zona_slug);

  if not found then
    raise exception 'No se puede confirmar: el vale no está autorizado o ya se recibió.';
  end if;
end;
$$;

revoke execute on function
  public.crear_vale(text, date, time, text, text, text, text, text, text, text, jsonb),
  public.resolver_vale(bigint, public.estado_vale, text),
  public.confirmar_recibido(bigint, text)
from public, anon;

grant execute on function
  public.crear_vale(text, date, time, text, text, text, text, text, text, text, jsonb),
  public.resolver_vale(bigint, public.estado_vale, text),
  public.confirmar_recibido(bigint, text)
to authenticated;
