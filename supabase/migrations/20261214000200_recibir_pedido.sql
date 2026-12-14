-- Recibir un pedido mueve existencias: lo que llega sale del almacén general
-- y entra al inventario de la zona.
--
-- Por cada renglón ligado a un producto:
-- · Origen: el producto del almacén general (el mismo, o el de igual nombre
--   si el renglón apunta al producto de la zona). Si no hay, no se descuenta.
-- · Destino: el producto de la zona con el mismo nombre; si no existe, se
--   crea copiando categoría, unidad, costo y precio.
-- Los renglones escritos a mano (sin producto) no mueven existencias.

-- Lo que se movería al recibir: para mostrarlo antes de confirmar.
create function public.movimientos_pedido(p_id bigint)
returns table (
  orden smallint,
  nombre text,
  unidad text,
  pedido integer,
  surtido integer,
  producto_id bigint,
  origen_id bigint,
  origen_existencia integer,
  destino_id bigint,
  destino_existencia integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select i.orden, i.nombre, coalesce(p.unidad, ''), i.cantidad, i.surtido, i.producto_id,
         o.id, o.existencia, d.id, d.existencia
  from public.vales v
  join public.vale_items i on i.vale_id = v.id
  left join public.productos p on p.id = i.producto_id
  left join lateral (
    select o.id, o.existencia
    from public.productos o
    where p.id is not null
      and o.zona_slug is null
      and (o.id = p.id or lower(btrim(o.nombre)) = lower(btrim(p.nombre)))
    order by (o.id = p.id) desc, o.id
    limit 1
  ) o on true
  left join lateral (
    select d.id, d.existencia
    from public.productos d
    where p.id is not null
      and d.zona_slug = v.zona_slug
      and (d.id = p.id or lower(btrim(d.nombre)) = lower(btrim(p.nombre)))
    order by (d.id = p.id) desc, d.id
    limit 1
  ) d on true
  where v.id = p_id and public.puede_ver_zona(v.zona_slug)
  order by i.orden;
$$;

drop function public.confirmar_recibido(bigint, text);

-- La zona del pedido (o Dirección) confirma lo que llegó y se mueven las
-- existencias. p_recibidos: [{ "orden": int, "cantidad": int }, …]; el
-- renglón que no venga usa lo surtido o, si no hay, lo pedido.
create function public.confirmar_recibido(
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
  recibido integer;
  destino bigint;
begin
  if not public.tiene_acceso() then
    raise exception 'Esta cuenta no tiene acceso.';
  end if;

  select id, zona_slug into ped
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
    select (r ->> 'cantidad')::integer into recibido
    from jsonb_array_elements(coalesce(p_recibidos, '[]')) r
    where (r ->> 'orden')::integer = mov.orden
    limit 1;
    recibido := coalesce(recibido, mov.surtido, mov.pedido);
    if recibido < 0 then
      raise exception 'Renglón %: la cantidad recibida no puede ser negativa.', mov.orden;
    end if;

    update public.vale_items set surtido = recibido
    where vale_id = p_id and orden = mov.orden;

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

revoke execute on function
  public.movimientos_pedido(bigint),
  public.confirmar_recibido(bigint, text, jsonb)
from public, anon;

grant execute on function
  public.movimientos_pedido(bigint),
  public.confirmar_recibido(bigint, text, jsonb)
to authenticated;
