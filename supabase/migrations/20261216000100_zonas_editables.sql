-- Dirección agrega y edita zonas desde Configuración.
--
-- El slug (la URL, /zonas/<slug>) se fija al crear la zona y no cambia:
-- pacientes, productos, cuentas y pedidos lo usan como referencia. Borrar una
-- zona solo se puede si nada la usa (las llaves foráneas son `restrict`).

grant insert, update, delete on public.zonas to authenticated;

create policy "Solo Dirección agrega zonas"
  on public.zonas for insert
  to authenticated
  with check (public.es_direccion());

create policy "Solo Dirección edita zonas"
  on public.zonas for update
  to authenticated
  using (public.es_direccion())
  with check (public.es_direccion());

create policy "Solo Dirección elimina zonas"
  on public.zonas for delete
  to authenticated
  using (public.es_direccion());

-- El slug no se edita: se usa en URLs y en otras tablas.
create function public.slug_inmutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.slug is distinct from old.slug then
    raise exception 'La clave de la zona no se puede cambiar.';
  end if;
  return new;
end;
$$;

create trigger al_editar_zona
  before update on public.zonas
  for each row execute function public.slug_inmutable();
