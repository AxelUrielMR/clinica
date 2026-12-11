-- Zonas actuales del centro médico (las mismas que lib/dashboard-data.ts).
insert into public.zonas (slug, nombre, nombre_corto, icono, etiqueta_agenda, orden)
values
  ('quirofano', 'Quirófano', 'Quirófano', 'surgical', 'Programar cirugía', 1),
  ('sala-de-curaciones', 'Sala de curaciones', 'Curaciones', 'healing', null, 2),
  ('hospitalizacion', 'Central de enfermería (Hospitalización)', 'Hospitalización', 'bed', null, 3),
  ('pediatria', 'Central de enfermería (Pediatría)', 'Pediatría', 'child_care', null, 4),
  ('consultorio', 'Consultorio', 'Consultorio', 'stethoscope', null, 5)
on conflict (slug) do nothing;
