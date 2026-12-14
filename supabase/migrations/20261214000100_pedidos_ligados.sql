-- Pedidos a Dirección (antes "vales") ligados al inventario y al paciente.
--
-- · Cada renglón puede apuntar a un producto del inventario (producto_id);
--   si no está en el inventario, queda solo el nombre escrito.
-- · El pedido puede ser para un paciente (paciente_id); el nombre se copia
--   en `paciente` para que el pedido se lea igual si el paciente se borra.
--
-- Pedir no carga nada a la cuenta del paciente: eso se hace desde su
-- expediente al usar el insumo.

alter table public.vale_items
  add column producto_id bigint references public.productos (id) on delete set null;

alter table public.vales
  add column paciente_id bigint references public.pacientes (id) on delete set null;

create index vales_paciente_idx on public.vales (paciente_id) where paciente_id is not null;

drop function public.crear_vale(text, date, time, text, text, text, text, text, text, text, jsonb);

-- p_items: [{ "nombre": text, "cantidad": int, "surtido": int | null, "producto_id": int | null }, …]
create function public.crear_vale(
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
    );
  end loop;

  return nuevo_id;
end;
$$;

revoke execute on function
  public.crear_vale(text, date, time, text, text, bigint, text, text, text, text, jsonb)
from public, anon;

grant execute on function
  public.crear_vale(text, date, time, text, text, bigint, text, text, text, text, jsonb)
to authenticated;
