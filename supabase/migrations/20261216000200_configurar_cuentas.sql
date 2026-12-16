-- Dirección asigna la zona de una cuenta (o la hace Dirección) y la activa o
-- desactiva desde Configuración.
--
-- El alta del usuario (correo + contraseña) la hace el servidor con la llave
-- secreta de Supabase; el trigger `al_crear_usuario` crea el perfil vacío y
-- esta función lo completa.

create function public.configurar_cuenta(
  p_cuenta uuid,
  p_nombre text,
  p_direccion boolean,
  p_zona text,
  p_activo boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  nombre_limpio text := btrim(coalesce(p_nombre, ''));
  zona_final text := case when p_direccion then null else nullif(btrim(coalesce(p_zona, '')), '') end;
begin
  if not public.es_direccion() then
    raise exception 'Solo Dirección puede configurar las cuentas.' using errcode = '42501';
  end if;
  if nombre_limpio = '' then
    raise exception 'Escribe el nombre de la cuenta.';
  end if;
  if not p_direccion and zona_final is null then
    raise exception 'Elige la zona de la cuenta.';
  end if;
  if zona_final is not null and not exists (select 1 from public.zonas where slug = zona_final) then
    raise exception 'Esa zona no existe.';
  end if;
  if not exists (select 1 from public.perfiles where id = p_cuenta) then
    raise exception 'No se encontró la cuenta.';
  end if;

  -- Que Dirección no se quede fuera del panel
  if p_cuenta = (select auth.uid()) and (not p_direccion or not p_activo) then
    raise exception 'No puedes quitarte el acceso de Dirección ni desactivar tu propia cuenta.';
  end if;

  update public.perfiles
  set nombre = nombre_limpio,
      direccion = p_direccion,
      zona_slug = zona_final,
      activo = p_activo
  where id = p_cuenta;
end;
$$;

revoke execute on function public.configurar_cuenta(uuid, text, boolean, text, boolean)
  from public, anon;
grant execute on function public.configurar_cuenta(uuid, text, boolean, text, boolean)
  to authenticated;
