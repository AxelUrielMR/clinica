-- Cuenta final completa, controlados por ml solo en Quirófano y stock por área.
--
-- 1. Stock: Dirección solo modifica el almacén general; cada zona, lo suyo.
--    Dirección sigue leyendo todo para avisar de faltantes y sobrantes, y
--    los productos llevan un máximo opcional para detectar el sobre stock.
-- 2. Los tabuladores por ml (medicamento controlado) solo se ven en Quirófano.
-- 3. El tiempo de estancia se cobra al dar de alta: antes había que cargarlo
--    a mano y, si nadie lo hacía, la cuenta final salía incompleta.

-- 1. Stock ------------------------------------------------------------------

alter table public.productos
  add column maximo integer,
  add constraint maximo_desde_minimo check (maximo is null or maximo >= greatest(minimo, 1));
comment on column public.productos.maximo is
  'Existencia por encima de la cual hay sobre stock; null = sin aviso.';

-- La cuenta puede modificar existencias de la zona (null = almacén general).
create function public.puede_editar_stock(zona text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when public.es_direccion() then zona is null
    else coalesce(zona = public.mi_zona(), false)
  end;
$$;

revoke execute on function public.puede_editar_stock(text) from public, anon;
grant execute on function public.puede_editar_stock(text) to authenticated;

drop policy "Se registran productos en la zona propia (Dirección, en cualquiera)" on public.productos;
drop policy "Se editan productos de la zona propia sin moverlos a otra" on public.productos;
drop policy "Se eliminan productos de la zona propia" on public.productos;

create policy "Dirección registra en el almacén general; cada zona, en la suya"
  on public.productos for insert
  to authenticated
  with check (public.puede_editar_stock(zona_slug));

create policy "Dirección edita el almacén general; cada zona, lo suyo"
  on public.productos for update
  to authenticated
  using (public.puede_editar_stock(zona_slug))
  with check (public.puede_editar_stock(zona_slug));

create policy "Dirección elimina del almacén general; cada zona, de lo suyo"
  on public.productos for delete
  to authenticated
  using (public.puede_editar_stock(zona_slug));

-- Dirección ya no ve aquí el mismo producto repetido por cada zona: solo el
-- del almacén general. Una zona ve los suyos y los del almacén general.
create or replace function public.insumos_para_cargo()
returns table (
  id bigint,
  codigo text,
  nombre text,
  categoria text,
  unidad text,
  existencia integer,
  precio numeric,
  zona_slug text
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.codigo, p.nombre, p.categoria, p.unidad, p.existencia, p.precio, p.zona_slug
  from public.productos p
  where public.tiene_acceso()
    and (p.zona_slug is null or public.puede_editar_stock(p.zona_slug))
  order by p.nombre, p.id;
$$;

-- Igual que antes, salvo de qué inventarios puede descontar cada cuenta.
create or replace function public.cargar_insumo(
  p_paciente bigint,
  p_producto bigint,
  p_cantidad integer,
  p_precio numeric,
  p_cirugia bigint,
  p_notas text
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  pac record;
  prod record;
  est public.estancias;
  zona_cirugia text;
  v_precio numeric(12, 2);
  nuevo_id bigint;
begin
  if not public.tiene_acceso() then
    raise exception 'Esta cuenta no tiene acceso.';
  end if;
  if p_cantidad is null or p_cantidad <= 0 then
    raise exception 'La cantidad debe ser mayor que cero.';
  end if;

  select id, zona_slug, estado into pac
  from public.pacientes
  where id = p_paciente and public.puede_ver_zona(zona_slug);
  if not found then
    raise exception 'No se encontró el paciente o no es de tu zona.';
  end if;
  if pac.estado = 'alta' and not public.es_direccion() then
    raise exception 'El paciente ya fue dado de alta: solo Dirección puede agregarle cargos.';
  end if;

  if p_cirugia is not null then
    select zona_slug into zona_cirugia
    from public.cirugias where id = p_cirugia and paciente_id = p_paciente;
    if not found then
      raise exception 'La cirugía no es de este paciente.';
    end if;
  end if;

  est := public.estancia_para_cargo(p_paciente, zona_cirugia);
  if est.id is null then
    est := public.estancia_para_cargo(p_paciente, null);
  end if;
  if est.id is null then
    raise exception 'El paciente no tiene estancias registradas.';
  end if;

  -- Del almacén general o, si es una cuenta de zona, de la suya
  select id, nombre, categoria, unidad, existencia, precio as precio_venta into prod
  from public.productos
  where id = p_producto and (zona_slug is null or public.puede_editar_stock(zona_slug))
  for update;
  if not found then
    raise exception 'No se encontró el producto o es del stock de otra área.';
  end if;
  if prod.existencia < p_cantidad then
    raise exception 'Solo hay % % de %.', prod.existencia, prod.unidad, prod.nombre;
  end if;

  v_precio := coalesce(prod.precio_venta, p_precio);
  if v_precio is null or v_precio < 0 then
    raise exception '% no tiene precio de venta: escríbelo para cargarlo.', prod.nombre;
  end if;

  update public.productos set existencia = existencia - p_cantidad where id = prod.id;

  insert into public.cargos (
    paciente_id, estancia_id, zona_slug, cirugia_id, producto_id, categoria, concepto,
    cantidad, unidad, precio_unitario, lleva_iva, notas
  )
  values (
    p_paciente, est.id, est.zona_slug, p_cirugia, prod.id, prod.categoria, prod.nombre,
    p_cantidad, prod.unidad, v_precio, prod.categoria = 'Material', btrim(coalesce(p_notas, ''))
  )
  returning id into nuevo_id;

  return nuevo_id;
end;
$$;

-- 2. Controlados por ml -----------------------------------------------------
-- Los renglones de otras zonas no se borran, pero ya nadie los ve (tampoco
-- sus precios: la política de tabulador_filas pasa por esta).

drop policy "Dirección lee todas las tarifas; cada zona, las suyas" on public.tarifas;
create policy "Dirección lee las tarifas; cada zona, las suyas; por ml, Quirófano"
  on public.tarifas for select
  to authenticated
  using (public.puede_ver_zona(zona_slug) and (unidad <> 'ml' or zona_slug = 'quirofano'));

-- 3. Estancia en la cuenta final ---------------------------------------------

alter table public.tarifas
  add column es_estancia boolean not null default false,
  add constraint estancia_por_hora check (not es_estancia or unidad = 'hora');
comment on column public.tarifas.es_estancia is
  'Se cobra sola al dar de alta, por el tiempo que el paciente estuvo en la zona.';

update public.tarifas set es_estancia = true
where unidad = 'hora' and (nombre ilike '%estancia%' or nombre ilike '%habitaci_n%');

-- Lo que cuesta cada estancia del paciente en las zonas que cobran estancia.
-- La que sigue abierta se calcula hasta p_momento (o ahora). Las horas se
-- redondean hacia arriba a la media hora, como en el panel.
create function public.estancias_por_cobrar(p_paciente bigint, p_momento timestamptz default null)
returns table (
  estancia_id bigint,
  zona_slug text,
  tarifa_id bigint,
  concepto text,
  fin timestamptz,
  horas numeric,
  -- null = el tabulador todavía no tiene precios
  importe numeric,
  lleva_iva boolean,
  -- Alguien ya cargó esta tarifa desde que el paciente entró
  ya_cargada boolean,
  cargado numeric
)
language sql
stable
security definer
set search_path = ''
as $$
  select e.id, e.zona_slug, t.id, t.nombre, f.fin, h.horas,
         case
           when not t.usa_tabulador then round(h.horas * t.precio, 2)
           when exists (select 1 from public.tabulador_filas x where x.tarifa_id = t.id)
             then public.precio_tabulador(t.id, h.horas)
         end,
         t.lleva_iva, c.cuantos > 0, c.suma
  from public.pacientes p
  join public.estancias e on e.paciente_id = p.id
  join public.tarifas t on t.zona_slug = e.zona_slug and t.es_estancia
  cross join lateral (
    select greatest(e.entrada, coalesce(e.salida, p_momento, now())) as fin
  ) f
  cross join lateral (
    select greatest(0.5, ceil(round(extract(epoch from f.fin - e.entrada) / 60) / 30) / 2) as horas
  ) h
  cross join lateral (
    select count(*) as cuantos, coalesce(sum(g.importe), 0) as suma
    from public.cargos g
    where g.paciente_id = p.id and g.tarifa_id = t.id and g.momento >= e.entrada
  ) c
  where p.id = p_paciente and public.puede_ver_zona(p.zona_slug)
  order by e.entrada, e.id, t.orden, t.id;
$$;

-- Carga las estancias que faltan. Interna: la llaman las dos de abajo, que
-- revisan permisos y bloquean al paciente.
create function public.cargar_estancias(p_paciente bigint, p_momento timestamptz)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  cuantas integer;
begin
  insert into public.cargos (
    paciente_id, estancia_id, zona_slug, tarifa_id, categoria, concepto,
    detalle, cantidad, unidad, precio_unitario, lleva_iva, momento
  )
  select p_paciente, x.estancia_id, x.zona_slug, x.tarifa_id, 'Servicio', x.concepto,
         case when t.usa_tabulador then trim_scale(x.horas)::text || ' h' else '' end,
         case when t.usa_tabulador then 1 else x.horas end,
         case when t.usa_tabulador then 'servicio' else 'hora' end,
         case when t.usa_tabulador then x.importe else t.precio end,
         x.lleva_iva, x.fin
  from public.estancias_por_cobrar(p_paciente, p_momento) x
  join public.tarifas t on t.id = x.tarifa_id
  where not x.ya_cargada and x.importe is not null;
  get diagnostics cuantas = row_count;
  return cuantas;
end;
$$;

-- Alta del paciente, ahora con el cobro de su estancia en la misma operación.
drop function public.dar_alta_paciente(bigint, timestamptz);
create function public.dar_alta_paciente(
  p_paciente bigint,
  p_momento timestamptz,
  p_cobrar_estancia boolean default false
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  pac record;
  entrada_abierta timestamptz;
  momento timestamptz := coalesce(p_momento, now());
begin
  if not public.tiene_acceso() then
    raise exception 'Esta cuenta no tiene acceso.';
  end if;

  select id, estado into pac
  from public.pacientes
  where id = p_paciente and public.puede_ver_zona(zona_slug)
  for update;
  if not found then
    raise exception 'No se encontró el paciente o no es de tu zona.';
  end if;
  if pac.estado = 'alta' then
    raise exception 'El paciente ya fue dado de alta.';
  end if;
  if momento > now() + interval '5 minutes' then
    raise exception 'La hora del alta no puede ser futura.';
  end if;

  select entrada into entrada_abierta
  from public.estancias
  where paciente_id = p_paciente and salida is null;
  if entrada_abierta is not null and momento < entrada_abierta then
    raise exception 'La hora del alta es anterior a su entrada a la zona actual.';
  end if;

  if p_cobrar_estancia then
    perform public.cargar_estancias(p_paciente, momento);
  end if;

  perform set_config('angeles.momento', momento::text, true);
  update public.pacientes set estado = 'alta' where id = p_paciente;
  perform set_config('angeles.momento', '', true);
end;
$$;

-- Para altas que ya se dieron sin cobrar la estancia. Solo Dirección, como
-- cualquier cargo después del alta. Devuelve cuántos cargos hizo.
create function public.cobrar_estancias(p_paciente bigint)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.es_direccion() then
    raise exception 'Solo Dirección puede agregar cargos después del alta.' using errcode = '42501';
  end if;
  perform 1 from public.pacientes where id = p_paciente and estado = 'alta' for update;
  if not found then
    raise exception 'La estancia se cobra al dar de alta al paciente.';
  end if;
  return public.cargar_estancias(p_paciente, null);
end;
$$;

revoke execute on function public.cargar_estancias(bigint, timestamptz)
  from public, anon, authenticated;
revoke execute on function
  public.estancias_por_cobrar(bigint, timestamptz),
  public.dar_alta_paciente(bigint, timestamptz, boolean),
  public.cobrar_estancias(bigint)
from public, anon;
grant execute on function
  public.estancias_por_cobrar(bigint, timestamptz),
  public.dar_alta_paciente(bigint, timestamptz, boolean),
  public.cobrar_estancias(bigint)
to authenticated;
