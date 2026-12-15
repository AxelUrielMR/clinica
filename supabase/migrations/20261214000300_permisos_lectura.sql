-- Permiso de lectura para las cuentas con sesión en las primeras tablas.
--
-- Las migraciones posteriores ya dan sus grants explícitos; estas dependían
-- de los grants automáticos de Supabase, que los proyectos nuevos ya no dan.
-- Sin ellos, leer `perfiles` falla y el login dice "cuenta desactivada".
-- Qué filas ve cada cuenta lo sigue decidiendo RLS; las escrituras van por
-- funciones security definer.

grant usage on schema public to authenticated;

grant select on public.perfiles, public.zonas, public.vales, public.vale_items
  to authenticated;
