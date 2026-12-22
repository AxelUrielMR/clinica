-- Tabuladores: tarifas cuyo precio sale de una tabla y no de una
-- multiplicación (oxígeno por flujo, estancia por horas, medicamento
-- controlado por mililitros). Solo Dirección cambia los precios.
--
-- Cómo se cobra una tarifa con tabulador:
-- · litro-hora: el renglón es el flujo (L/h) y su precio es por hora;
--   se multiplica por las horas.
-- · las demás (hora, ml…): el renglón es la cantidad y su precio es el total.
--   Una cantidad intermedia sube al renglón siguiente: de 8 a 24 horas no hay
--   renglones, así que después de 8 horas se cobra el día completo. Si pasa
--   del último renglón, se cobran bloques completos más lo que sobra
--   (30 h = 24 h + 6 h).

alter table public.tarifas drop constraint tarifas_unidad_check;
alter table public.tarifas add constraint tarifas_unidad_check
  check (unidad in ('hora', 'litro-hora', 'servicio', 'pieza', 'ml'));

alter table public.tarifas add column usa_tabulador boolean not null default false;
comment on column public.tarifas.usa_tabulador is
  'El precio sale de tabulador_filas; `precio` no se usa.';

-- Lo que se cobra por ml es medicamento controlado: por ley, sin IVA
alter table public.tarifas add constraint ml_sin_iva check (unidad <> 'ml' or not lleva_iva);

create table public.tabulador_filas (
  tarifa_id bigint not null references public.tarifas (id) on delete cascade,
  -- Litros por hora, horas o mililitros, según la unidad de la tarifa
  cantidad numeric(8, 2) not null check (cantidad > 0),
  -- MXN sin IVA
  precio numeric(12, 2) not null check (precio >= 0),
  primary key (tarifa_id, cantidad)
);

comment on table public.tabulador_filas is 'Renglones (cantidad → precio) de las tarifas con tabulador.';

alter table public.tabulador_filas enable row level security;

-- La subconsulta pasa por la RLS de tarifas.
create policy "Se lee el tabulador de las tarifas que se pueden ver"
  on public.tabulador_filas for select
  to authenticated
  using (exists (select 1 from public.tarifas t where t.id = tarifa_id));

-- Se escribe solo con guardar_tabulador
revoke all on public.tabulador_filas from anon, authenticated;
grant select on public.tabulador_filas to authenticated;

-- Reemplaza los renglones de un tabulador. Con p_en_todas, también los del
-- mismo concepto en las demás zonas. Devuelve cuántas zonas cambiaron.
-- p_filas: [{ "cantidad": number, "precio": number }, …]
create function public.guardar_tabulador(p_tarifa bigint, p_filas jsonb, p_en_todas boolean)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  tar record;
  destinos bigint[];
begin
  if not public.es_direccion() then
    raise exception 'Solo Dirección puede cambiar las tarifas.' using errcode = '42501';
  end if;
  if p_filas is null or jsonb_typeof(p_filas) <> 'array' then
    raise exception 'Solicitud no válida.';
  end if;

  select id, nombre, unidad into tar
  from public.tarifas where id = p_tarifa and usa_tabulador;
  if not found then
    raise exception 'No se encontró el tabulador.';
  end if;

  select array_agg(id) into destinos
  from public.tarifas
  where id = tar.id
    or (coalesce(p_en_todas, false) and usa_tabulador
        and nombre = tar.nombre and unidad = tar.unidad);

  delete from public.tabulador_filas where tarifa_id = any (destinos);
  insert into public.tabulador_filas (tarifa_id, cantidad, precio)
  select d.id, f.cantidad, f.precio
  from unnest(destinos) as d (id)
  cross join jsonb_to_recordset(p_filas) as f (cantidad numeric, precio numeric);

  return cardinality(destinos);
end;
$$;

-- Total de una cantidad según el tabulador (ver la regla arriba).
create function public.precio_tabulador(p_tarifa bigint, p_cantidad numeric)
returns numeric
language plpgsql
stable
set search_path = ''
as $$
declare
  tope record;
  bloques numeric;
  resto numeric;
  total numeric;
begin
  select cantidad, precio into tope
  from public.tabulador_filas where tarifa_id = p_tarifa
  order by cantidad desc limit 1;
  if not found then
    raise exception 'Este tabulador todavía no tiene precios: Dirección los captura en la zona.';
  end if;

  bloques := floor(p_cantidad / tope.cantidad);
  resto := p_cantidad - bloques * tope.cantidad;
  total := bloques * tope.precio;
  if resto > 0 then
    total := total + (
      select precio from public.tabulador_filas
      where tarifa_id = p_tarifa and cantidad >= resto
      order by cantidad limit 1
    );
  end if;
  return total;
end;
$$;

-- cargar_tarifa, ahora con tabuladores. p_litros y p_horas solo se usan en
-- las tarifas litro-hora con tabulador.
drop function public.cargar_tarifa(bigint, bigint, numeric, text, bigint);

create function public.cargar_tarifa(
  p_paciente bigint,
  p_tarifa bigint,
  p_cantidad numeric,
  p_detalle text,
  p_cirugia bigint,
  p_litros numeric default null,
  p_horas numeric default null
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  pac record;
  tar record;
  est public.estancias;
  v_cantidad numeric := round(p_cantidad, 2);
  v_unidad text;
  v_precio numeric;
  v_detalle text := btrim(coalesce(p_detalle, ''));
  nuevo_id bigint;
begin
  if not public.tiene_acceso() then
    raise exception 'Esta cuenta no tiene acceso.';
  end if;
  if v_cantidad is null or v_cantidad <= 0 then
    raise exception 'La cantidad debe ser mayor que cero.';
  end if;

  select id, estado into pac
  from public.pacientes
  where id = p_paciente and public.puede_ver_zona(zona_slug);
  if not found then
    raise exception 'No se encontró el paciente o no es de tu zona.';
  end if;
  if pac.estado = 'alta' and not public.es_direccion() then
    raise exception 'El paciente ya fue dado de alta: solo Dirección puede agregarle cargos.';
  end if;

  select id, zona_slug, nombre, unidad, precio, lleva_iva, usa_tabulador into tar
  from public.tarifas
  where id = p_tarifa and public.puede_ver_zona(zona_slug);
  if not found then
    raise exception 'No se encontró la tarifa.';
  end if;

  if p_cirugia is not null and not exists (
    select 1 from public.cirugias where id = p_cirugia and paciente_id = p_paciente
  ) then
    raise exception 'La cirugía no es de este paciente.';
  end if;

  est := public.estancia_para_cargo(p_paciente, tar.zona_slug);
  if est.id is null then
    raise exception 'El paciente no ha estado en la zona de esa tarifa.';
  end if;

  v_unidad := tar.unidad;
  v_precio := tar.precio;

  if tar.usa_tabulador and tar.unidad = 'litro-hora' then
    if p_litros is null or p_horas is null or p_litros <= 0 or p_horas <= 0 then
      raise exception 'Escribe los litros por hora y las horas.';
    end if;
    -- El flujo no se cobra por bloques: tiene que estar en el tabulador
    select precio into v_precio
    from public.tabulador_filas
    where tarifa_id = tar.id and cantidad >= p_litros
    order by cantidad limit 1;
    if not found then
      raise exception 'El tabulador de % no tiene precio para % L/h.', tar.nombre, p_litros;
    end if;
    v_cantidad := round(p_horas, 2);
    v_unidad := 'hora';
  elsif tar.usa_tabulador then
    -- El renglón ya es el total: un cargo con la cantidad en el detalle
    v_precio := public.precio_tabulador(tar.id, v_cantidad);
    v_detalle := concat_ws(
      ' · ',
      trim_scale(v_cantidad)::text || ' ' || case tar.unidad when 'hora' then 'h' else tar.unidad end,
      nullif(v_detalle, '')
    );
    v_cantidad := 1;
    v_unidad := 'servicio';
  end if;

  insert into public.cargos (
    paciente_id, estancia_id, zona_slug, cirugia_id, tarifa_id, categoria, concepto,
    detalle, cantidad, unidad, precio_unitario, lleva_iva
  )
  values (
    p_paciente, est.id, est.zona_slug, p_cirugia, tar.id,
    case when tar.unidad = 'ml' then 'Medicamento controlado' else 'Servicio' end,
    tar.nombre, v_detalle, v_cantidad, v_unidad, v_precio, tar.lleva_iva
  )
  returning id into nuevo_id;

  return nuevo_id;
end;
$$;

revoke execute on function public.precio_tabulador(bigint, numeric)
  from public, anon, authenticated;
revoke execute on function
  public.guardar_tabulador(bigint, jsonb, boolean),
  public.cargar_tarifa(bigint, bigint, numeric, text, bigint, numeric, numeric)
from public, anon;
grant execute on function
  public.guardar_tabulador(bigint, jsonb, boolean),
  public.cargar_tarifa(bigint, bigint, numeric, text, bigint, numeric, numeric)
to authenticated;

-- Tabuladores del centro (hoja de precios de dic 2026). Solo entran los de
-- zonas que ya existen; en una base nueva los agrega seed.sql.
insert into public.tarifas (zona_slug, nombre, unidad, precio, orden, usa_tabulador)
select v.zona, v.nombre, v.unidad, 0, v.orden, true
from (
  values
    ('hospitalizacion', 'Uso de habitación (estancia hospitalaria)', 'hora', 1),
    ('hospitalizacion', 'Uso de oxígeno', 'litro-hora', 2),
    ('quirofano', 'Uso de oxígeno', 'litro-hora', 3)
) as v (zona, nombre, unidad, orden)
join public.zonas z on z.slug = v.zona
on conflict (zona_slug, nombre) do update set unidad = excluded.unidad, usa_tabulador = true;

-- Medicamentos controlados por ml: faltan los precios, los captura Dirección
insert into public.tarifas (zona_slug, nombre, unidad, precio, orden, usa_tabulador)
select z.slug, m.nombre, 'ml', 0, m.orden, true
from public.zonas z
cross join (
  values
    ('Bicarbonato', 20), ('Lidocaína', 21), ('Sevorane', 22), ('Propofol', 23),
    ('Bupivacaína con epinefrina', 24), ('Bupivacaína simple', 25)
) as m (nombre, orden)
where z.slug in ('quirofano', 'hospitalizacion', 'sala-de-curaciones')
on conflict (zona_slug, nombre) do nothing;

insert into public.tabulador_filas (tarifa_id, cantidad, precio)
select t.id, f.cantidad, f.precio
from public.tarifas t
join (
  values
    ('hora', 1, 100), ('hora', 2, 200), ('hora', 3, 300), ('hora', 4, 400), ('hora', 5, 500),
    ('hora', 6, 600), ('hora', 7, 700), ('hora', 8, 800), ('hora', 24, 1500),
    ('litro-hora', 1, 20), ('litro-hora', 2, 45), ('litro-hora', 3, 50), ('litro-hora', 4, 70),
    ('litro-hora', 5, 80), ('litro-hora', 6, 90), ('litro-hora', 7, 100), ('litro-hora', 8, 120),
    ('litro-hora', 9, 140), ('litro-hora', 10, 160)
) as f (unidad, cantidad, precio) on f.unidad = t.unidad
where t.usa_tabulador
on conflict do nothing;
