-- Zonas, perfiles y roles.
--
-- Cada cuenta es de una zona (quirofano@…, pediatria@…), no de una persona.
-- Alta de una cuenta:
--   1. Authentication → Users → Add user (correo + contraseña).
--   2. Table Editor → perfiles: en la fila que se creó sola, elegir `rol`
--      y `zona_slug`. Hasta entonces la cuenta no puede entrar al panel.
-- Admin (Dirección) no lleva zona: ve todas.

-- Roles ---------------------------------------------------------------------

create type public.rol as enum ('admin', 'medico', 'enfermeria', 'recepcion');

-- Zonas ---------------------------------------------------------------------

create table public.zonas (
  slug text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  nombre text not null,
  nombre_corto text not null,
  -- Nombre del ícono de Material Symbols, p. ej. 'surgical'
  icono text not null,
  -- Acción principal del detalle, p. ej. 'Programar cirugía'
  etiqueta_agenda text,
  orden integer not null default 0,
  creado_en timestamptz not null default now()
);

comment on table public.zonas is 'Áreas del centro médico; cada cuenta no admin pertenece a una.';

-- Perfiles ------------------------------------------------------------------

create table public.perfiles (
  id uuid primary key references auth.users (id) on delete cascade,
  -- Copia del correo para reconocer la cuenta en el Table Editor
  correo text not null,
  -- Nombre que se muestra en el panel, p. ej. 'Quirófano'
  nombre text not null default '',
  -- null = cuenta recién creada, todavía sin acceso
  rol public.rol,
  zona_slug text references public.zonas (slug) on update cascade on delete restrict,
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  -- Admin ve todas las zonas, así que no lleva una
  constraint admin_sin_zona check (rol is distinct from 'admin' or zona_slug is null)
);

comment on table public.perfiles is 'Rol y zona de cada cuenta. Se llena a mano desde el panel de Supabase.';
comment on column public.perfiles.rol is 'admin, medico, enfermeria o recepcion. Vacío = sin acceso.';
comment on column public.perfiles.zona_slug is 'Zona de la cuenta. Obligatoria salvo para admin.';

create index perfiles_zona_slug_idx on public.perfiles (zona_slug);

-- Crea el perfil vacío en cuanto se da de alta el usuario en Authentication.
create function public.crear_perfil()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.perfiles (id, correo)
  values (new.id, coalesce(new.email, ''));
  return new;
end;
$$;

create trigger al_crear_usuario
  after insert on auth.users
  for each row execute function public.crear_perfil();

-- Mantiene el correo al día si se cambia en Authentication.
create function public.sincronizar_correo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.perfiles set correo = coalesce(new.email, '') where id = new.id;
  return new;
end;
$$;

create trigger al_cambiar_correo
  after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function public.sincronizar_correo();

-- Ayudantes para las políticas ---------------------------------------------
-- security definer para leer perfiles sin volver a pasar por su RLS.

create function public.mi_rol()
returns public.rol
language sql
stable
security definer
set search_path = ''
as $$
  select rol from public.perfiles where id = (select auth.uid()) and activo;
$$;

create function public.mi_zona()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select zona_slug from public.perfiles where id = (select auth.uid()) and activo;
$$;

create function public.es_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.mi_rol() = 'admin', false);
$$;

-- La cuenta puede ver la zona: es admin o es su zona.
create function public.puede_ver_zona(zona text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.es_admin() or coalesce(zona = public.mi_zona(), false);
$$;

revoke execute on function public.mi_rol(), public.mi_zona(), public.es_admin(),
  public.puede_ver_zona(text) from public, anon;
grant execute on function public.mi_rol(), public.mi_zona(), public.es_admin(),
  public.puede_ver_zona(text) to authenticated;

revoke execute on function public.crear_perfil(), public.sincronizar_correo()
  from public, anon, authenticated;

-- RLS -----------------------------------------------------------------------
-- Las altas y cambios de rol/zona se hacen desde el panel de Supabase, que
-- no pasa por RLS. Desde la app solo se lee.

alter table public.zonas enable row level security;
alter table public.perfiles enable row level security;

create policy "Cuentas activas leen las zonas"
  on public.zonas for select
  to authenticated
  using (public.mi_rol() is not null);

create policy "Cada cuenta lee su perfil; admin lee todos"
  on public.perfiles for select
  to authenticated
  using (id = (select auth.uid()) or public.es_admin());
