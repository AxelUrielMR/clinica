-- El cargo a mano sale solo del stock de la cuenta que lo registra: una zona,
-- del suyo; Dirección, del almacén general. Lo que la zona no tenga lo pide
-- para el paciente, y el pedido lo carga y lo descuenta del almacén general.
--
-- Igual que antes, salvo de qué inventario puede descontar cada cuenta.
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

  -- Una zona, de su stock; Dirección, del almacén general
  select id, nombre, categoria, unidad, existencia, precio as precio_venta into prod
  from public.productos
  where id = p_producto and public.puede_editar_stock(zona_slug)
  for update;
  if not found then
    raise exception 'El producto no es de tu stock: pídelo a Dirección para el paciente.';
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
