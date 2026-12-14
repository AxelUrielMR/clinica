-- Cuentas de pacientes: tarifas de zona, estancias, cargos y cirugías.
--
-- · tarifas: lo que cobra cada zona por uso (horas de quirófano, oxígeno,
--   dietas…). Solo Dirección las cambia.
-- · estancias: cada paso del paciente por una zona, con hora de entrada y de
--   salida. Se llevan solas: al registrar, trasladar o dar de alta.
-- · cargos: todo lo que se le cobra al paciente (insumos del inventario y
--   tarifas), dentro de una estancia. El precio se copia al cargar, para que
--   la cuenta no cambie si después cambian los precios.
-- · cirugías: expediente de cada cirugía de Quirófano (fecha, personal,
--   tiempo quirúrgico) y lo que se usó en ella.
--
-- IVA (16 %): por ley solo al material; los medicamentos (también los
-- controlados) van sin IVA. Las tarifas llevan IVA si así se marcan.
--
-- Las estancias y los cargos solo se escriben con las funciones de abajo,
-- que revisan permisos y mueven existencias.

-- Pacientes: hora de ingreso -------------------------------------------------

alter table public.pacientes add column hora_ingreso time(0) not null default '00:00';
alter table public.pacientes
  alter column hora_ingreso set default (now() at time zone 'America/Mexico_City')::time(0);

comment on column public.pacientes.hora_ingreso is 'Hora de ingreso (centro de México).';

-- Fecha y hora locales (centro de México) → marca de tiempo.
create function public.momento_local(fecha date, hora time)
returns timestamptz
language sql
immutable
set search_path = ''
as $$
  select (fecha + hora) at time zone 'America/Mexico_City';
$$;

-- Tarifas -------------------------------------------------------------------

create table public.tarifas (
  id bigint generated always as identity primary key,
  zona_slug text not null references public.zonas (slug) on update cascade on delete restrict,
  -- Concepto que aparece en la cuenta, p. ej. 'Uso de oxígeno'
  nombre text not null check (btrim(nombre) <> ''),
  unidad text not null check (unidad in ('hora', 'litro-hora', 'servicio', 'pieza')),
  -- Precio en MXN por unidad de cobro, sin IVA
  precio numeric(12, 2) not null check (precio >= 0),
  -- Lo que le cuesta a la clínica (p. ej. una dieta); null = sin capturar
  costo numeric(12, 2) check (costo >= 0),
  lleva_iva boolean not null default false,
  orden integer not null default 0,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  unique (zona_slug, nombre)
);

comment on table public.tarifas is 'Lo que cobra cada zona por uso de equipo, estancia, dietas…';

create index tarifas_zona_slug_idx on public.tarifas (zona_slug);

create trigger al_editar_tarifa
  before update on public.tarifas
  for each row execute function public.tocar_actualizado_en();

alter table public.tarifas enable row level security;

create policy "Dirección lee todas las tarifas; cada zona, las suyas"
  on public.tarifas for select
  to authenticated
  using (public.puede_ver_zona(zona_slug));

create policy "Solo Dirección registra tarifas"
  on public.tarifas for insert
  to authenticated
  with check (public.es_direccion());

create policy "Solo Dirección edita tarifas"
  on public.tarifas for update
  to authenticated
  using (public.es_direccion())
  with check (public.es_direccion());

create policy "Solo Dirección elimina tarifas"
  on public.tarifas for delete
  to authenticated
  using (public.es_direccion());

revoke all on public.tarifas from anon;
grant select, insert, update, delete on public.tarifas to authenticated;

-- Tarifas iniciales (precios de ejemplo). Solo entran las de zonas que ya
-- existen; en una base nueva las agrega seed.sql.
insert into public.tarifas (zona_slug, nombre, unidad, precio, orden)
select v.zona, v.nombre, v.unidad, v.precio, v.orden
from (
  values
    ('quirofano', 'Uso de sala quirúrgica', 'hora', 3500, 1),
    ('quirofano', 'Uso de máquina de anestesia', 'hora', 1200, 2),
    ('quirofano', 'Uso de oxígeno', 'litro-hora', 45, 3),
    ('quirofano', 'Uso de electrocauterio', 'hora', 800, 4),
    ('quirofano', 'Uso de monitor de signos vitales', 'hora', 350, 5),
    ('hospitalizacion', 'Uso de habitación (estancia hospitalaria)', 'hora', 180, 1),
    ('hospitalizacion', 'Uso de oxígeno', 'litro-hora', 45, 2),
    ('hospitalizacion', 'Dieta completa', 'servicio', 220, 3),
    ('hospitalizacion', 'Dieta blanda', 'servicio', 190, 4),
    ('hospitalizacion', 'Dieta líquida', 'servicio', 150, 5),
    ('pediatria', 'Uso de casco cefálico', 'hora', 120, 1),
    ('pediatria', 'Uso de oxígeno', 'litro-hora', 45, 2),
    ('pediatria', 'Uso de cuna térmica', 'hora', 250, 3)
) as v (zona, nombre, unidad, precio, orden)
join public.zonas z on z.slug = v.zona
on conflict (zona_slug, nombre) do nothing;

-- Estancias -----------------------------------------------------------------

create table public.estancias (
  id bigint generated always as identity primary key,
  paciente_id bigint not null references public.pacientes (id) on delete cascade,
  zona_slug text not null references public.zonas (slug) on update cascade on delete restrict,
  entrada timestamptz not null default now(),
  -- null = el paciente sigue en la zona
  salida timestamptz,
  constraint salida_despues_de_entrada check (salida is null or salida >= entrada)
);

comment on table public.estancias is 'Cada paso de un paciente por una zona, con entrada y salida.';

create index estancias_paciente_idx on public.estancias (paciente_id, entrada);
create index estancias_zona_idx on public.estancias (zona_slug) where salida is null;
-- Un paciente está en una sola zona a la vez
create unique index estancias_una_abierta_idx on public.estancias (paciente_id) where salida is null;

alter table public.estancias enable row level security;

-- La zona ve sus estancias aunque el paciente ya se haya ido; quien ve al
-- paciente ve todo su recorrido (la subconsulta pasa por la RLS de pacientes).
create policy "Estancias de la zona propia o de pacientes visibles"
  on public.estancias for select
  to authenticated
  using (
    public.puede_ver_zona(zona_slug)
    or exists (select 1 from public.pacientes p where p.id = paciente_id)
  );

revoke all on public.estancias from anon;
grant select on public.estancias to authenticated;

-- Momento de un traslado o alta: el que fijen las funciones de abajo, o ahora.
create function public.momento_movimiento()
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select coalesce(nullif(current_setting('angeles.momento', true), '')::timestamptz, now());
$$;

-- Abre la primera estancia al registrar un paciente.
create function public.abrir_primera_estancia()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_entrada timestamptz := public.momento_local(new.ingreso, new.hora_ingreso);
begin
  insert into public.estancias (paciente_id, zona_slug, entrada, salida)
  values (
    new.id, new.zona_slug, v_entrada,
    case when new.estado = 'alta' then greatest(v_entrada, now()) end
  );
  return new;
end;
$$;

create trigger abrir_estancia
  after insert on public.pacientes
  for each row execute function public.abrir_primera_estancia();

-- Lleva las estancias al cambiar la zona o el estado del paciente.
create function public.seguir_estancias()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  momento timestamptz := public.momento_movimiento();
  entrada_abierta timestamptz;
begin
  select entrada into entrada_abierta
  from public.estancias
  where paciente_id = new.id and salida is null;
  -- Un movimiento no puede quedar antes de la entrada a la zona actual
  if entrada_abierta is not null and momento < entrada_abierta then
    momento := greatest(now(), entrada_abierta);
  end if;

  if old.estado <> 'alta' and new.estado = 'alta' then
    -- Alta: cierra la estancia
    update public.estancias set salida = momento
    where paciente_id = new.id and salida is null;
  elsif old.estado = 'alta' and new.estado <> 'alta' then
    -- Reingreso: abre una estancia nueva
    insert into public.estancias (paciente_id, zona_slug, entrada)
    values (new.id, new.zona_slug, momento);
  elsif new.estado <> 'alta' and new.zona_slug is distinct from old.zona_slug then
    -- Traslado: cierra la estancia y abre otra en la zona nueva
    update public.estancias set salida = momento
    where paciente_id = new.id and salida is null;
    insert into public.estancias (paciente_id, zona_slug, entrada)
    values (new.id, new.zona_slug, momento);
  end if;

  -- Si se corrige la fecha u hora de ingreso, se corrige la primera entrada
  if (new.ingreso, new.hora_ingreso) is distinct from (old.ingreso, old.hora_ingreso) then
    update public.estancias e
    set entrada = public.momento_local(new.ingreso, new.hora_ingreso)
    where e.id = (
      select id from public.estancias
      where paciente_id = new.id
      order by entrada, id
      limit 1
    )
    and (e.salida is null or e.salida >= public.momento_local(new.ingreso, new.hora_ingreso));
  end if;

  return new;
end;
$$;

create trigger mover_estancias
  after update of zona_slug, estado, ingreso, hora_ingreso on public.pacientes
  for each row execute function public.seguir_estancias();

-- Pacientes que ya existían: una estancia abierta en su zona desde su ingreso.
insert into public.estancias (paciente_id, zona_slug, entrada, salida)
select p.id, p.zona_slug, public.momento_local(p.ingreso, p.hora_ingreso),
       case when p.estado = 'alta' then greatest(public.momento_local(p.ingreso, p.hora_ingreso), now()) end
from public.pacientes p
where not exists (select 1 from public.estancias e where e.paciente_id = p.id);

-- Traslado a otra zona, con la hora en que entra a la nueva. Lo puede hacer
-- la zona donde está el paciente o Dirección.
create function public.trasladar_paciente(p_paciente bigint, p_zona text, p_momento timestamptz)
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

  select id, zona_slug, estado into pac
  from public.pacientes
  where id = p_paciente and public.puede_ver_zona(zona_slug)
  for update;
  if not found then
    raise exception 'No se encontró el paciente o no es de tu zona.';
  end if;
  if pac.estado = 'alta' then
    raise exception 'El paciente ya fue dado de alta.';
  end if;
  if pac.zona_slug = p_zona then
    raise exception 'El paciente ya está en esa zona.';
  end if;
  if not exists (select 1 from public.zonas where slug = p_zona) then
    raise exception 'Elige la zona a la que pasa.';
  end if;
  if momento > now() + interval '5 minutes' then
    raise exception 'La hora del traslado no puede ser futura.';
  end if;

  select entrada into entrada_abierta
  from public.estancias
  where paciente_id = p_paciente and salida is null;
  if entrada_abierta is not null and momento < entrada_abierta then
    raise exception 'La hora del traslado es anterior a su entrada a la zona actual.';
  end if;

  perform set_config('angeles.momento', momento::text, true);
  update public.pacientes set zona_slug = p_zona where id = p_paciente;
  perform set_config('angeles.momento', '', true);
end;
$$;

-- Alta del paciente, con la hora en que sale.
create function public.dar_alta_paciente(p_paciente bigint, p_momento timestamptz)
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

  perform set_config('angeles.momento', momento::text, true);
  update public.pacientes set estado = 'alta' where id = p_paciente;
  perform set_config('angeles.momento', '', true);
end;
$$;

-- Cirugías ------------------------------------------------------------------

create type public.estado_cirugia as enum ('programada', 'en-curso', 'terminada', 'cancelada');

create table public.cirugias (
  id bigint generated always as identity primary key,
  paciente_id bigint not null references public.pacientes (id) on delete cascade,
  zona_slug text not null default 'quirofano'
    references public.zonas (slug) on update cascade on delete restrict,
  procedimiento text not null check (btrim(procedimiento) <> ''),
  fecha date not null,
  -- Hora programada; null = sin hora
  hora time(0),
  sala text not null default '',
  -- Tiempo quirúrgico: de inicio a fin
  inicio timestamptz,
  fin timestamptz,
  estado public.estado_cirugia not null default 'programada',
  notas text not null default '',
  creado_por uuid references auth.users (id) on delete set null default auth.uid(),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  constraint fin_despues_de_inicio check (fin is null or (inicio is not null and fin >= inicio))
);

comment on table public.cirugias is 'Expediente de cada cirugía: fecha, personal, tiempo quirúrgico.';

create index cirugias_zona_fecha_idx on public.cirugias (zona_slug, fecha);
create index cirugias_paciente_idx on public.cirugias (paciente_id);

create trigger al_editar_cirugia
  before update on public.cirugias
  for each row execute function public.tocar_actualizado_en();

create table public.cirugia_personal (
  id bigint generated always as identity primary key,
  cirugia_id bigint not null references public.cirugias (id) on delete cascade,
  orden smallint not null,
  nombre text not null check (btrim(nombre) <> ''),
  -- Cirujano, anestesiólogo, instrumentista…
  rol text not null default '',
  unique (cirugia_id, orden)
);

comment on table public.cirugia_personal is 'Personal asignado a cada cirugía.';

alter table public.cirugias enable row level security;
alter table public.cirugia_personal enable row level security;

create policy "Cirugías de la zona propia o de pacientes visibles"
  on public.cirugias for select
  to authenticated
  using (
    public.puede_ver_zona(zona_slug)
    or exists (select 1 from public.pacientes p where p.id = paciente_id)
  );

-- La subconsulta pasa por la política de cirugías.
create policy "Se lee el personal de las cirugías que se pueden ver"
  on public.cirugia_personal for select
  to authenticated
  using (exists (select 1 from public.cirugias c where c.id = cirugia_id));

revoke all on public.cirugias, public.cirugia_personal from anon;
grant select on public.cirugias, public.cirugia_personal to authenticated;

-- Registra (p_id null) o edita una cirugía con su personal.
-- p_personal: [{ "nombre": text, "rol": text }, …]
create function public.guardar_cirugia(
  p_id bigint,
  p_paciente bigint,
  p_procedimiento text,
  p_fecha date,
  p_hora time,
  p_sala text,
  p_notas text,
  p_personal jsonb
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  cir_id bigint := p_id;
  zona text;
begin
  if not public.tiene_acceso() then
    raise exception 'Esta cuenta no tiene acceso.';
  end if;
  if btrim(coalesce(p_procedimiento, '')) = '' then
    raise exception 'Escribe el procedimiento.';
  end if;
  if p_fecha is null then
    raise exception 'Escribe la fecha de la cirugía.';
  end if;
  if jsonb_typeof(coalesce(p_personal, '[]')) <> 'array' then
    raise exception 'Solicitud no válida.';
  end if;

  if cir_id is null then
    -- Quirófano (o Dirección) programa la cirugía de un paciente que ve
    zona := 'quirofano';
    if not public.puede_ver_zona(zona) then
      raise exception 'Solo Quirófano o Dirección pueden programar cirugías.';
    end if;
    if not exists (
      select 1 from public.pacientes
      where id = p_paciente and estado <> 'alta' and public.puede_ver_zona(zona_slug)
    ) then
      raise exception 'Elige un paciente de tu zona que no tenga alta.';
    end if;

    insert into public.cirugias (paciente_id, zona_slug, procedimiento, fecha, hora, sala, notas)
    values (
      p_paciente, zona, btrim(p_procedimiento), p_fecha, p_hora,
      btrim(coalesce(p_sala, '')), btrim(coalesce(p_notas, ''))
    )
    returning id into cir_id;
  else
    update public.cirugias
    set procedimiento = btrim(p_procedimiento),
        fecha = p_fecha,
        hora = p_hora,
        sala = btrim(coalesce(p_sala, '')),
        notas = btrim(coalesce(p_notas, ''))
    where id = cir_id and public.puede_ver_zona(zona_slug);
    if not found then
      raise exception 'No se encontró la cirugía o no es de tu zona.';
    end if;
    delete from public.cirugia_personal where cirugia_id = cir_id;
  end if;

  insert into public.cirugia_personal (cirugia_id, orden, nombre, rol)
  select cir_id, i.orden, btrim(i.item ->> 'nombre'), btrim(coalesce(i.item ->> 'rol', ''))
  from jsonb_array_elements(coalesce(p_personal, '[]')) with ordinality as i (item, orden)
  where btrim(coalesce(i.item ->> 'nombre', '')) <> '';

  return cir_id;
end;
$$;

-- Inicia, termina o cancela una cirugía. Al iniciar, si el paciente no está
-- en Quirófano, se traslada ahí a esa hora.
create function public.cambiar_estado_cirugia(p_id bigint, p_accion text, p_momento timestamptz)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  cir record;
  pac record;
  momento timestamptz := coalesce(p_momento, now());
begin
  if not public.tiene_acceso() then
    raise exception 'Esta cuenta no tiene acceso.';
  end if;

  select * into cir
  from public.cirugias
  where id = p_id and public.puede_ver_zona(zona_slug)
  for update;
  if not found then
    raise exception 'No se encontró la cirugía o no es de tu zona.';
  end if;
  if momento > now() + interval '5 minutes' then
    raise exception 'La hora no puede ser futura.';
  end if;

  if p_accion = 'iniciar' then
    if cir.estado <> 'programada' then
      raise exception 'Solo se puede iniciar una cirugía programada.';
    end if;
    select id, zona_slug, estado into pac from public.pacientes where id = cir.paciente_id;
    if pac.estado = 'alta' then
      raise exception 'El paciente ya fue dado de alta.';
    end if;
    if pac.zona_slug <> cir.zona_slug then
      if momento < coalesce(
        (select entrada from public.estancias where paciente_id = pac.id and salida is null),
        '-infinity'
      ) then
        raise exception 'La hora de inicio es anterior a la entrada del paciente a su zona actual.';
      end if;
      perform set_config('angeles.momento', momento::text, true);
      update public.pacientes set zona_slug = cir.zona_slug where id = pac.id;
      perform set_config('angeles.momento', '', true);
    end if;
    update public.cirugias
    set estado = 'en-curso', inicio = momento,
        fecha = (momento at time zone 'America/Mexico_City')::date
    where id = p_id;
  elsif p_accion = 'terminar' then
    if cir.estado <> 'en-curso' then
      raise exception 'Solo se puede terminar una cirugía en curso.';
    end if;
    if momento < cir.inicio then
      raise exception 'La hora de fin es anterior al inicio.';
    end if;
    update public.cirugias set estado = 'terminada', fin = momento where id = p_id;
  elsif p_accion = 'cancelar' then
    if cir.estado not in ('programada', 'en-curso') then
      raise exception 'Esta cirugía ya no se puede cancelar.';
    end if;
    update public.cirugias set estado = 'cancelada' where id = p_id;
  else
    raise exception 'Acción no válida.';
  end if;
end;
$$;

-- Cargos --------------------------------------------------------------------

create table public.cargos (
  id bigint generated always as identity primary key,
  paciente_id bigint not null references public.pacientes (id) on delete cascade,
  estancia_id bigint not null references public.estancias (id) on delete cascade,
  -- La zona de la estancia: así se divide la cuenta
  zona_slug text not null references public.zonas (slug) on update cascade on delete restrict,
  cirugia_id bigint references public.cirugias (id) on delete set null,
  -- De dónde salió: un producto del inventario o una tarifa de la zona
  producto_id bigint references public.productos (id) on delete set null,
  tarifa_id bigint references public.tarifas (id) on delete set null,
  categoria text not null
    check (categoria in ('Medicamento', 'Medicamento controlado', 'Material', 'Servicio')),
  -- Copia del nombre y del precio al momento de cargar
  concepto text not null check (btrim(concepto) <> ''),
  -- P. ej. '3 L/h × 5 h'
  detalle text not null default '',
  cantidad numeric(12, 2) not null check (cantidad > 0),
  unidad text not null default '',
  precio_unitario numeric(12, 2) not null check (precio_unitario >= 0),
  lleva_iva boolean not null,
  importe numeric(14, 2) generated always as (round(cantidad * precio_unitario, 2)) stored,
  -- Lote, receta, indicación…
  notas text not null default '',
  momento timestamptz not null default now(),
  registrado_por uuid references auth.users (id) on delete set null default auth.uid(),
  creado_en timestamptz not null default now(),
  constraint un_origen check (producto_id is null or tarifa_id is null),
  -- Por ley: el material lleva IVA; los medicamentos, no
  constraint iva_por_ley check (
    case categoria
      when 'Material' then lleva_iva
      when 'Servicio' then true
      else not lleva_iva
    end
  )
);

comment on table public.cargos is 'Todo lo que se le cobra a un paciente, por estancia (zona).';

create index cargos_paciente_idx on public.cargos (paciente_id, momento);
create index cargos_zona_momento_idx on public.cargos (zona_slug, momento);
create index cargos_cirugia_idx on public.cargos (cirugia_id) where cirugia_id is not null;

alter table public.cargos enable row level security;

create policy "Cargos de la zona propia o de pacientes visibles"
  on public.cargos for select
  to authenticated
  using (
    public.puede_ver_zona(zona_slug)
    or exists (select 1 from public.pacientes p where p.id = paciente_id)
  );

revoke all on public.cargos from anon;
grant select on public.cargos to authenticated;

-- Estancia a la que va un cargo: la de la zona pedida si el paciente ha
-- estado ahí (la más reciente), o la actual (o la última, si ya tiene alta).
create function public.estancia_para_cargo(p_paciente bigint, p_zona text)
returns public.estancias
language sql
stable
set search_path = ''
as $$
  select e.*
  from public.estancias e
  where e.paciente_id = p_paciente
    and (p_zona is null or e.zona_slug = p_zona)
  order by (e.salida is null) desc, e.entrada desc, e.id desc
  limit 1;
$$;

-- Carga un producto del inventario: descuenta la existencia y copia el
-- precio. p_precio solo se usa si el producto no tiene precio de venta.
create function public.cargar_insumo(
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

  -- Del almacén general o de una zona que la cuenta ve
  select id, nombre, categoria, unidad, existencia, precio as precio_venta into prod
  from public.productos
  where id = p_producto and (zona_slug is null or public.puede_ver_zona(zona_slug))
  for update;
  if not found then
    raise exception 'No se encontró el producto.';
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

-- Carga una tarifa de zona (horas, litros por hora, servicios…). Va a la
-- estancia del paciente en la zona de la tarifa.
create function public.cargar_tarifa(
  p_paciente bigint,
  p_tarifa bigint,
  p_cantidad numeric,
  p_detalle text,
  p_cirugia bigint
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
  nuevo_id bigint;
begin
  if not public.tiene_acceso() then
    raise exception 'Esta cuenta no tiene acceso.';
  end if;
  if p_cantidad is null or p_cantidad <= 0 then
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

  select id, zona_slug, nombre, unidad, precio, lleva_iva into tar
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

  insert into public.cargos (
    paciente_id, estancia_id, zona_slug, cirugia_id, tarifa_id, categoria, concepto,
    detalle, cantidad, unidad, precio_unitario, lleva_iva
  )
  values (
    p_paciente, est.id, est.zona_slug, p_cirugia, tar.id, 'Servicio', tar.nombre,
    btrim(coalesce(p_detalle, '')), round(p_cantidad, 2), tar.unidad, tar.precio, tar.lleva_iva
  )
  returning id into nuevo_id;

  return nuevo_id;
end;
$$;

-- Quita un cargo; si era un producto, regresa la existencia.
create function public.eliminar_cargo(p_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  car record;
begin
  if not public.tiene_acceso() then
    raise exception 'Esta cuenta no tiene acceso.';
  end if;

  delete from public.cargos
  where id = p_id and public.puede_ver_zona(zona_slug)
  returning producto_id, cantidad into car;
  if not found then
    raise exception 'No se encontró el cargo o no es de tu zona.';
  end if;

  if car.producto_id is not null then
    update public.productos
    set existencia = existencia + car.cantidad::integer
    where id = car.producto_id;
  end if;
end;
$$;

-- Productos que se pueden cargar a un paciente: los de las zonas que la
-- cuenta ve y los del almacén general.
create function public.insumos_para_cargo()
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
    and (p.zona_slug is null or public.puede_ver_zona(p.zona_slug))
  order by p.nombre, p.id;
$$;

-- Permisos de las funciones -------------------------------------------------

revoke execute on function
  public.momento_local(date, time),
  public.momento_movimiento(),
  public.abrir_primera_estancia(),
  public.seguir_estancias(),
  public.estancia_para_cargo(bigint, text)
from public, anon, authenticated;

revoke execute on function
  public.trasladar_paciente(bigint, text, timestamptz),
  public.dar_alta_paciente(bigint, timestamptz),
  public.guardar_cirugia(bigint, bigint, text, date, time, text, text, jsonb),
  public.cambiar_estado_cirugia(bigint, text, timestamptz),
  public.cargar_insumo(bigint, bigint, integer, numeric, bigint, text),
  public.cargar_tarifa(bigint, bigint, numeric, text, bigint),
  public.eliminar_cargo(bigint),
  public.insumos_para_cargo()
from public, anon;

grant execute on function
  public.trasladar_paciente(bigint, text, timestamptz),
  public.dar_alta_paciente(bigint, timestamptz),
  public.guardar_cirugia(bigint, bigint, text, date, time, text, text, jsonb),
  public.cambiar_estado_cirugia(bigint, text, timestamptz),
  public.cargar_insumo(bigint, bigint, integer, numeric, bigint, text),
  public.cargar_tarifa(bigint, bigint, numeric, text, bigint),
  public.eliminar_cargo(bigint),
  public.insumos_para_cargo()
to authenticated;
