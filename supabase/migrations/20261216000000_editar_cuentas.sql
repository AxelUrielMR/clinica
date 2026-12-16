-- Dirección edita el nombre y el correo de las cuentas desde Configuración.
--
-- El correo es el de inicio de sesión (auth.users); el trigger
-- `al_cambiar_correo` copia el cambio a `perfiles.correo`. La cuenta entra
-- con el correo nuevo y la misma contraseña, sin confirmar por correo.

create function public.editar_cuenta(p_cuenta uuid, p_nombre text, p_correo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  nombre_limpio text := btrim(coalesce(p_nombre, ''));
  correo_limpio text := lower(btrim(coalesce(p_correo, '')));
begin
  if not public.es_direccion() then
    raise exception 'Solo Dirección puede editar las cuentas.' using errcode = '42501';
  end if;
  if nombre_limpio = '' then
    raise exception 'Escribe el nombre de la cuenta.';
  end if;
  if correo_limpio !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Escribe un correo válido, p. ej. quirofano@clinica.mx.';
  end if;
  if not exists (select 1 from public.perfiles where id = p_cuenta) then
    raise exception 'No se encontró la cuenta.';
  end if;
  if exists (
    select 1 from auth.users where lower(email) = correo_limpio and id <> p_cuenta
  ) then
    raise exception 'Ya hay otra cuenta con ese correo.' using errcode = '23505';
  end if;

  update public.perfiles set nombre = nombre_limpio where id = p_cuenta;

  update auth.users
  set email = correo_limpio, updated_at = now()
  where id = p_cuenta and email is distinct from correo_limpio;

  -- La identidad de correo guarda su propia copia del correo.
  update auth.identities
  set identity_data = jsonb_set(identity_data, '{email}', to_jsonb(correo_limpio)),
      updated_at = now()
  where user_id = p_cuenta and provider = 'email';
end;
$$;

revoke execute on function public.editar_cuenta(uuid, text, text) from public, anon;
grant execute on function public.editar_cuenta(uuid, text, text) to authenticated;
