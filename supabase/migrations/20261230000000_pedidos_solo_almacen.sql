-- Solo se piden productos del almacén general, desde cualquier zona.
--
-- Igual que antes, salvo que un renglón ya no puede apuntar a un producto del
-- stock de una zona. Los pedidos que ya existen no cambian.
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
      select p.nombre into prod_nombre
      from public.productos p
      where p.id = item.producto_id and p.zona_slug is null;
      if not found then
        raise exception 'Renglón %: el producto no es del almacén general. Búscalo de nuevo en la lista.', item.orden;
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
