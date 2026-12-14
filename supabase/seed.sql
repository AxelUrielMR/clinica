-- Zonas actuales del centro médico (las mismas que lib/dashboard-data.ts).
insert into public.zonas (slug, nombre, nombre_corto, icono, etiqueta_agenda, orden)
values
  ('quirofano', 'Quirófano', 'Quirófano', 'surgical', 'Programar cirugía', 1),
  ('sala-de-curaciones', 'Sala de curaciones', 'Curaciones', 'healing', null, 2),
  ('hospitalizacion', 'Central de enfermería (Hospitalización)', 'Hospitalización', 'bed', null, 3),
  ('pediatria', 'Central de enfermería (Pediatría)', 'Pediatría', 'child_care', null, 4),
  ('consultorio', 'Consultorio', 'Consultorio', 'stethoscope', null, 5)
on conflict (slug) do nothing;

-- Tarifas de uso por zona (precios de ejemplo; Dirección los cambia en el panel).
insert into public.tarifas (zona_slug, nombre, unidad, precio, orden)
values
  ('quirofano', 'Uso de sala quirúrgica', 'hora', 3500, 1),
  ('quirofano', 'Uso de máquina de anestesia', 'hora', 1200, 2),
  ('quirofano', 'Uso de oxígeno', 'litro-hora', 45, 3),
  ('quirofano', 'Uso de electrocauterio', 'hora', 800, 4),
  ('quirofano', 'Uso de monitor de signos vitales', 'hora', 350, 5),
  ('hospitalizacion', 'Uso de habitación (estancia hospitalaria)', 'hora', 180, 1),
  ('hospitalizacion', 'Uso de oxígeno', 'litro-hora', 45, 2),
  ('hospitalizacion', 'Dieta completa', 'servicio', 220, 3),
  ('hospitalizacion', 'Dieta blanda', 'servicio', 190, 4),
  ('hospitalizacion', 'Dieta líquida', 'servicio', 150, 5),
  ('pediatria', 'Uso de casco cefálico', 'hora', 120, 1),
  ('pediatria', 'Uso de oxígeno', 'litro-hora', 45, 2),
  ('pediatria', 'Uso de cuna térmica', 'hora', 250, 3)
on conflict (zona_slug, nombre) do nothing;
