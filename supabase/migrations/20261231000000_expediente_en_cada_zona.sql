-- El expediente se queda en cada zona por la que pasó el paciente.
--
-- Antes, al trasladarlo, la zona anterior dejaba de verlo. Ahora lo conserva
-- en solo lectura: sus datos, su estancia ahí y lo que se gastó ahí. Lo de
-- las demás zonas lo ven solo la zona donde está ahora y Dirección.
--
-- No mueve datos: también reaparecen los pacientes trasladados antes de esto.
-- Editar, cargar, trasladar, dar de alta y eliminar siguen siendo de la zona
-- actual (sus políticas y funciones no cambian).

-- La zona de la cuenta tuvo al paciente. security definer: la política de
-- estancias consulta pacientes, y sin esto se llamarían una a otra sin fin.
create function public.paso_por_mi_zona(p_paciente bigint)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.estancias e
    where e.paciente_id = p_paciente and e.zona_slug = public.mi_zona()
  );
$$;

revoke execute on function public.paso_por_mi_zona(bigint) from public, anon;
grant execute on function public.paso_por_mi_zona(bigint) to authenticated;

drop policy "Dirección lee todos los pacientes; cada zona, los suyos" on public.pacientes;
create policy "Dirección lee todos; cada zona, los que tiene o tuvo"
  on public.pacientes for select
  to authenticated
  using (public.puede_ver_zona(zona_slug) or public.paso_por_mi_zona(id));

-- Estas tres dejaban ver todo a quien viera al paciente. Ahora que las zonas
-- anteriores también lo ven, se pide que esté en la zona de la cuenta.
drop policy "Estancias de la zona propia o de pacientes visibles" on public.estancias;
create policy "Estancias de la zona propia o de pacientes que están en ella"
  on public.estancias for select
  to authenticated
  using (
    public.puede_ver_zona(zona_slug)
    or exists (
      select 1 from public.pacientes p
      where p.id = paciente_id and public.puede_ver_zona(p.zona_slug)
    )
  );

drop policy "Cirugías de la zona propia o de pacientes visibles" on public.cirugias;
create policy "Cirugías de la zona propia o de pacientes que están en ella"
  on public.cirugias for select
  to authenticated
  using (
    public.puede_ver_zona(zona_slug)
    or exists (
      select 1 from public.pacientes p
      where p.id = paciente_id and public.puede_ver_zona(p.zona_slug)
    )
  );

drop policy "Cargos de la zona propia o de pacientes visibles" on public.cargos;
create policy "Cargos de la zona propia o de pacientes que están en ella"
  on public.cargos for select
  to authenticated
  using (
    public.puede_ver_zona(zona_slug)
    or exists (
      select 1 from public.pacientes p
      where p.id = paciente_id and public.puede_ver_zona(p.zona_slug)
    )
  );

-- Igual que antes, pero la zona anterior ve el costo de su propia estancia
-- (se carga a la cuenta hasta el alta).
create or replace function public.estancias_por_cobrar(p_paciente bigint, p_momento timestamptz default null)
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
  where p.id = p_paciente
    and (public.puede_ver_zona(p.zona_slug) or public.puede_ver_zona(e.zona_slug))
  order by e.entrada, e.id, t.orden, t.id;
$$;
