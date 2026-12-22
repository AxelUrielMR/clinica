-- Oxígeno: precio propio por 24 horas en cada flujo, como en la hoja de
-- precios del centro (3 L/h cuesta $1,700 el día, no 24 × $50), y tabulador
-- de oxígeno también en Pediatría.

alter table public.tabulador_filas
  add column precio_24h numeric(12, 2) check (precio_24h >= 0);
comment on column public.tabulador_filas.precio_24h is
  'Solo litro-hora: precio de 24 horas seguidas; null = 24 × precio.';

create or replace function public.guardar_tabulador(p_tarifa bigint, p_filas jsonb, p_en_todas boolean)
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
  insert into public.tabulador_filas (tarifa_id, cantidad, precio, precio_24h)
  select d.id, f.cantidad, f.precio, case when tar.unidad = 'litro-hora' then f.precio_24h end
  from unnest(destinos) as d (id)
  cross join jsonb_to_recordset(p_filas) as f (cantidad numeric, precio numeric, precio_24h numeric);

  return cardinality(destinos);
end;
$$;

create or replace function public.cargar_tarifa(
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
  v_precio_24h numeric;
  v_total numeric;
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
    select precio, precio_24h into v_precio, v_precio_24h
    from public.tabulador_filas
    where tarifa_id = tar.id and cantidad >= p_litros
    order by cantidad limit 1;
    if not found then
      raise exception 'El tabulador de % no tiene precio para % L/h.', tar.nombre, p_litros;
    end if;
    v_cantidad := round(p_horas, 2);
    v_unidad := 'hora';
    -- Cada 24 horas completas van al precio del día; el resto, por hora
    v_total := floor(v_cantidad / 24) * coalesce(v_precio_24h, 24 * v_precio)
      + mod(v_cantidad, 24) * v_precio;
    if v_total <> v_cantidad * v_precio then
      -- No es horas × precio: un cargo por el total (el detalle dice las horas)
      v_precio := round(v_total, 2);
      v_cantidad := 1;
      v_unidad := 'servicio';
    end if;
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

-- Precios de 24 horas de la hoja. Un renglón cuyo precio por hora ya se editó
-- no se toca.
update public.tabulador_filas f
set precio_24h = h.precio_24h
from (
  values
    (1, 20, 480), (2, 45, 1080), (3, 50, 1700), (4, 70, 1680), (5, 80, 1920),
    (6, 90, 2160), (7, 100, 2400), (8, 120, 2880), (9, 140, 3360), (10, 160, 3840)
) as h (cantidad, precio, precio_24h), public.tarifas t
where t.id = f.tarifa_id and t.usa_tabulador and t.unidad = 'litro-hora'
  and f.cantidad = h.cantidad and f.precio = h.precio and f.precio_24h is null;

-- Pediatría: el tabulador de oxígeno de Hospitalización, con sus precios de hoy
insert into public.tarifas (zona_slug, nombre, unidad, precio, orden, usa_tabulador)
select 'pediatria', 'Uso de oxígeno', 'litro-hora', 0, 2, true
from public.zonas where slug = 'pediatria'
on conflict (zona_slug, nombre) do update set unidad = excluded.unidad, usa_tabulador = true;

insert into public.tabulador_filas (tarifa_id, cantidad, precio, precio_24h)
select p.id, f.cantidad, f.precio, f.precio_24h
from public.tarifas p
join public.tarifas h
  on h.zona_slug = 'hospitalizacion' and h.nombre = p.nombre and h.unidad = p.unidad
join public.tabulador_filas f on f.tarifa_id = h.id
where p.zona_slug = 'pediatria' and p.nombre = 'Uso de oxígeno'
  and not exists (select 1 from public.tabulador_filas x where x.tarifa_id = p.id);
