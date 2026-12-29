-- Pedir para un paciente lo carga a su cuenta en ese momento.
--
-- Antes, recibir el pedido pasaba el material del almacén general a la zona y
-- después había que registrar el cargo a mano, que lo descontaba otra vez.
-- Ahora, en un pedido para un paciente, el cargo es la única baja:
-- · Al pedir: se carga lo pedido y sale del almacén general.
-- · Si Dirección lo rechaza: se quita el cargo y regresa la existencia.
-- · Al recibir: si llegó otra cantidad, se ajustan el cargo y la existencia.
--   Nada entra al stock de la zona: ya es del paciente.
-- Lo que no se pudo cargar al pedir (sin existencia o sin precio) se intenta
-- de nuevo al recibir. Lo escrito a mano no se carga: no tiene precio.
--
-- Los pedidos sin paciente siguen igual: del almacén general a la zona.

alter table public.cargos
  add column vale_item_id bigint references public.vale_items (id) on delete set null;
comment on column public.cargos.vale_item_id is
  'Renglón del pedido que hizo este cargo; null = se registró a mano.';
create index cargos_vale_item_idx on public.cargos (vale_item_id) where vale_item_id is not null;

alter table public.vale_items add column cargado boolean not null default false;
comment on column public.vale_items.cargado is
  'Ya se cargó al paciente. Sigue en true si alguien quita el cargo, para no repetirlo al recibir.';

-- Pedidos que siguen abiertos y que alguien ya cargó a mano: no repetirlos
update public.vale_items i
set cargado = true
from public.vales v
where v.id = i.vale_id
  and v.paciente_id is not null
  and v.recibido_en is null
  and v.estado <> 'rechazado'
  and exists (
    select 1 from public.cargos c
    where c.paciente_id = v.paciente_id
      and c.momento >= v.creado_en
      and lower(btrim(c.concepto)) = lower(btrim(i.nombre))
  );

-- Carga un renglón al paciente del pedido y lo descuenta del almacén general.
-- Interna: la llaman crear_vale y confirmar_recibido, que revisan permisos.
-- Si no hay existencia: con p_exigir es un error; sin él, queda por cargar.
create function public.cargar_renglon_pedido(p_item bigint, p_cantidad integer, p_exigir boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  ren record;
  prod record;
  origen record;
  est public.estancias;
  v_precio numeric(12, 2);
begin
  select i.orden, i.producto_id, v.id as vale_id, v.zona_slug, v.paciente_id, p.estado
  into ren
  from public.vale_items i
  join public.vales v on v.id = i.vale_id
  join public.pacientes p on p.id = v.paciente_id
  where i.id = p_item and not i.cargado;
  if not found or ren.producto_id is null then
    return;
  end if;
  -- Después del alta, solo Dirección agrega cargos
  if ren.estado = 'alta' and not public.es_direccion() then
    return;
  end if;

  select id, nombre, categoria, unidad, precio into prod
  from public.productos where id = ren.producto_id;

  -- El del almacén general: el mismo o el de igual nombre
  select o.id, o.existencia, o.precio into origen
  from public.productos o
  where o.zona_slug is null
    and (o.id = prod.id or lower(btrim(o.nombre)) = lower(btrim(prod.nombre)))
  order by (o.id = prod.id) desc, o.id
  limit 1
  for update;

  v_precio := coalesce(origen.precio, prod.precio);
  if v_precio is null then
    return;
  end if;

  est := public.estancia_para_cargo(ren.paciente_id, ren.zona_slug);
  if est.id is null then
    est := public.estancia_para_cargo(ren.paciente_id, null);
  end if;
  if est.id is null then
    return;
  end if;

  if origen.id is not null then
    if origen.existencia < p_cantidad then
      if p_exigir then
        raise exception 'Renglón % (%): el almacén general solo tiene %.',
          ren.orden, prod.nombre, origen.existencia;
      end if;
      return;
    end if;
    update public.productos set existencia = existencia - p_cantidad where id = origen.id;
  end if;

  -- producto_id es de donde salió: si no salió del almacén, quitar el cargo
  -- no debe regresar existencia a ningún lado.
  insert into public.cargos (
    paciente_id, estancia_id, zona_slug, producto_id, vale_item_id, categoria, concepto,
    cantidad, unidad, precio_unitario, lleva_iva, notas
  )
  values (
    ren.paciente_id, est.id, est.zona_slug, origen.id, p_item, prod.categoria, prod.nombre,
    p_cantidad, prod.unidad, v_precio, prod.categoria = 'Material', 'Pedido #' || ren.vale_id
  );
  update public.vale_items set cargado = true where id = p_item;
end;
$$;

revoke execute on function public.cargar_renglon_pedido(bigint, integer, boolean)
  from public, anon, authenticated;

-- Igual que antes, y si es para un paciente carga cada renglón a su cuenta.
create or replace function public.crear_vale(
  p_zona text,
  p_fecha date,
  p_hora time,
  p_solicitante text,
  p_cama text,
  p_paciente_id bigint,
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
  nuevo_item bigint;
  nombre_paciente text := '';
  item record;
  prod_nombre text;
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

  if p_paciente_id is not null then
    select nombre into nombre_paciente
    from public.pacientes
    where id = p_paciente_id and public.puede_ver_zona(zona_slug);
    if not found then
      raise exception 'El paciente no es de tu zona.';
    end if;
  end if;

  insert into public.vales (
    zona_slug, fecha, hora, solicitante, cama, paciente, paciente_id, quien_surte,
    supervisor_guardia, supervisor_farmacia, observaciones, creado_por
  )
  values (
    p_zona, p_fecha, p_hora, btrim(p_solicitante), btrim(coalesce(p_cama, '')),
    nombre_paciente, p_paciente_id, btrim(coalesce(p_quien_surte, '')),
    btrim(coalesce(p_supervisor_guardia, '')), btrim(coalesce(p_supervisor_farmacia, '')),
    btrim(coalesce(p_observaciones, '')), (select auth.uid())
  )
  returning id into nuevo_id;

  for item in
    select i.orden,
           btrim(coalesce(i.item ->> 'nombre', '')) as nombre,
           (i.item ->> 'cantidad')::integer as cantidad,
           (i.item ->> 'surtido')::integer as surtido,
           (i.item ->> 'producto_id')::bigint as producto_id
    from jsonb_array_elements(p_items) with ordinality as i (item, orden)
  loop
    prod_nombre := null;
    if item.producto_id is not null then
      -- Del almacén general o de una zona que la cuenta ve
      select p.nombre into prod_nombre
      from public.productos p
      where p.id = item.producto_id
        and (p.zona_slug is null or public.puede_ver_zona(p.zona_slug));
      if not found then
        raise exception 'Renglón %: no se encontró el producto.', item.orden;
      end if;
    end if;

    insert into public.vale_items (vale_id, orden, nombre, cantidad, surtido, producto_id)
    values (
      nuevo_id, item.orden, coalesce(prod_nombre, item.nombre), item.cantidad, item.surtido,
      item.producto_id
    )
    returning id into nuevo_item;

    if p_paciente_id is not null then
      perform public.cargar_renglon_pedido(nuevo_item, item.cantidad, false);
    end if;
  end loop;

  return nuevo_id;
end;
$$;

-- Igual que antes; al rechazar, quita los cargos y regresa las existencias.
create or replace function public.resolver_vale(
  p_id bigint,
  p_estado public.estado_vale,
  p_motivo text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  car record;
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

  if p_estado = 'rechazado' then
    for car in
      delete from public.cargos
      where vale_item_id in (select id from public.vale_items where vale_id = p_id)
      returning producto_id, cantidad
    loop
      update public.productos set existencia = existencia + car.cantidad::integer
      where id = car.producto_id;
    end loop;
  end if;
end;
$$;

-- Confirma lo que llegó. Sin paciente, pasa del almacén general a la zona;
-- con paciente, solo se ajusta (o se hace, si faltaba) el cargo.
create or replace function public.confirmar_recibido(
  p_id bigint,
  p_supervisor_guardia text,
  p_recibidos jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  ped record;
  mov record;
  prod record;
  ren record;
  car record;
  recibido integer;
  diferencia integer;
  destino bigint;
begin
  if not public.tiene_acceso() then
    raise exception 'Esta cuenta no tiene acceso.';
  end if;

  select id, zona_slug, paciente_id into ped
  from public.vales
  where id = p_id
    and estado = 'autorizado'
    and recibido_en is null
    and public.puede_ver_zona(zona_slug)
  for update;
  if not found then
    raise exception 'No se puede confirmar: el pedido no está autorizado o ya se recibió.';
  end if;

  for mov in select * from public.movimientos_pedido(p_id) loop
    recibido := null;
    select (r ->> 'cantidad')::integer into recibido
    from jsonb_array_elements(coalesce(p_recibidos, '[]')) r
    where (r ->> 'orden')::integer = mov.orden
    limit 1;
    recibido := coalesce(recibido, mov.surtido, mov.pedido);
    if recibido < 0 then
      raise exception 'Renglón %: la cantidad recibida no puede ser negativa.', mov.orden;
    end if;

    update public.vale_items set surtido = recibido
    where vale_id = p_id and orden = mov.orden
    returning id, cargado into ren;

    -- Para un paciente: el cargo ya es la baja. (`cargado` sin paciente: su
    -- expediente se borró, pero el material ya se había descontado.)
    if ped.paciente_id is not null or ren.cargado then
      if not ren.cargado then
        if recibido > 0 then
          perform public.cargar_renglon_pedido(ren.id, recibido, true);
        end if;
        continue;
      end if;

      select id, producto_id, cantidad into car
      from public.cargos where vale_item_id = ren.id
      for update;
      -- Sin cargo: alguien lo quitó de la cuenta y la existencia ya regresó
      if not found then
        continue;
      end if;
      diferencia := recibido - car.cantidad::integer;
      if diferencia = 0 then
        continue;
      end if;
      if car.producto_id is not null then
        update public.productos set existencia = existencia - diferencia
        where id = car.producto_id and existencia >= diferencia;
        if not found then
          raise exception 'Renglón % (%): el almacén general solo tiene % más.',
            mov.orden, mov.nombre,
            (select existencia from public.productos where id = car.producto_id);
        end if;
      end if;
      if recibido = 0 then
        delete from public.cargos where id = car.id;
      else
        update public.cargos set cantidad = recibido where id = car.id;
      end if;
      continue;
    end if;

    if mov.producto_id is null or recibido = 0 then
      continue;
    end if;

    -- Sale del almacén general
    if mov.origen_id is not null then
      update public.productos set existencia = existencia - recibido
      where id = mov.origen_id and existencia >= recibido;
      if not found then
        raise exception 'Renglón % (%): el almacén general solo tiene %.',
          mov.orden, mov.nombre,
          (select existencia from public.productos where id = mov.origen_id);
      end if;
    end if;

    -- Entra a la zona (se busca de nuevo: un renglón anterior pudo crearlo)
    select nombre, categoria, unidad, costo, precio into prod
    from public.productos where id = mov.producto_id;
    destino := null;
    select d.id into destino
    from public.productos d
    where d.zona_slug = ped.zona_slug
      and (d.id = mov.producto_id or lower(btrim(d.nombre)) = lower(btrim(prod.nombre)))
    order by (d.id = mov.producto_id) desc, d.id
    limit 1;
    if destino is not null then
      update public.productos set existencia = existencia + recibido where id = destino;
    else
      insert into public.productos (nombre, categoria, existencia, minimo, unidad, zona_slug, costo, precio)
      values (prod.nombre, prod.categoria, recibido, 0, prod.unidad, ped.zona_slug, prod.costo, prod.precio);
    end if;
  end loop;

  update public.vales
  set recibido_en = now(),
      recibido_por = (select auth.uid()),
      supervisor_guardia = coalesce(nullif(btrim(coalesce(p_supervisor_guardia, '')), ''), supervisor_guardia)
  where id = p_id;
end;
$$;
