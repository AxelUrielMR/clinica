-- Pacientes.
--
-- Cada paciente pertenece a una zona. Una cuenta de zona solo ve, registra,
-- edita y elimina pacientes de su zona, y no puede moverlos a otra; Dirección
-- ve todos y puede cambiarlos de zona.

create type public.estado_paciente as enum ('en-atencion', 'hospitalizado', 'en-espera', 'alta');

create table public.pacientes (
  id bigint generated always as identity primary key,
  -- Si no se manda, la zona de la cuenta que lo registra
  zona_slug text not null default public.mi_zona()
    references public.zonas (slug) on update cascade on delete restrict,
  nombre text not null check (btrim(nombre) <> ''),
  edad smallint not null check (edad between 0 and 130),
  sexo text not null default '' check (sexo in ('', 'Femenino', 'Masculino')),
  tipo_sangre text not null default ''
    check (tipo_sangre in ('', 'O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-')),
  expediente text not null default '',
  medico text not null default '',
  estado public.estado_paciente not null default 'en-espera',
  ingreso date not null default current_date,
  notas text not null default '',
  creado_por uuid references auth.users (id) on delete set null default auth.uid(),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

comment on table public.pacientes is 'Pacientes del centro médico, cada uno en una zona.';

create index pacientes_zona_slug_idx on public.pacientes (zona_slug);

-- Mantiene actualizado_en al día.
create function public.tocar_actualizado_en()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.actualizado_en = now();
  return new;
end;
$$;

create trigger al_editar_paciente
  before update on public.pacientes
  for each row execute function public.tocar_actualizado_en();

-- Permisos ------------------------------------------------------------------
-- puede_ver_zona: Dirección cualquier zona; cada cuenta, solo la suya. En
-- update, `with check` impide que una zona mueva a un paciente a otra.

alter table public.pacientes enable row level security;

create policy "Dirección lee todos los pacientes; cada zona, los suyos"
  on public.pacientes for select
  to authenticated
  using (public.puede_ver_zona(zona_slug));

create policy "Se registran pacientes en la zona propia (Dirección, en cualquiera)"
  on public.pacientes for insert
  to authenticated
  with check (public.puede_ver_zona(zona_slug));

create policy "Se editan pacientes de la zona propia sin moverlos a otra"
  on public.pacientes for update
  to authenticated
  using (public.puede_ver_zona(zona_slug))
  with check (public.puede_ver_zona(zona_slug));

create policy "Se eliminan pacientes de la zona propia"
  on public.pacientes for delete
  to authenticated
  using (public.puede_ver_zona(zona_slug));

revoke all on public.pacientes from anon;
grant select, insert, update, delete on public.pacientes to authenticated;
