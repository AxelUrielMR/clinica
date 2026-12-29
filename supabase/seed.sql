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

-- Tabuladores (los mismos de la migración 20261222000000).
insert into public.tarifas (zona_slug, nombre, unidad, precio, orden, usa_tabulador)
select v.zona, v.nombre, v.unidad, 0, v.orden, true
from (
  values
    ('hospitalizacion', 'Uso de habitación (estancia hospitalaria)', 'hora', 1),
    ('hospitalizacion', 'Uso de oxígeno', 'litro-hora', 2),
    ('quirofano', 'Uso de oxígeno', 'litro-hora', 3),
    ('pediatria', 'Uso de oxígeno', 'litro-hora', 2)
) as v (zona, nombre, unidad, orden)
join public.zonas z on z.slug = v.zona
on conflict (zona_slug, nombre) do update set unidad = excluded.unidad, usa_tabulador = true;

-- Medicamentos controlados por ml, solo en Quirófano: faltan los precios, los
-- captura Dirección
insert into public.tarifas (zona_slug, nombre, unidad, precio, orden, usa_tabulador)
select z.slug, m.nombre, 'ml', 0, m.orden, true
from public.zonas z
cross join (
  values
    ('Bicarbonato', 20), ('Lidocaína', 21), ('Sevorane', 22), ('Propofol', 23),
    ('Bupivacaína con epinefrina', 24), ('Bupivacaína simple', 25)
) as m (nombre, orden)
where z.slug = 'quirofano'
on conflict (zona_slug, nombre) do nothing;

insert into public.tabulador_filas (tarifa_id, cantidad, precio)
select t.id, f.cantidad, f.precio
from public.tarifas t
join (
  values
    ('hora', 1, 100), ('hora', 2, 200), ('hora', 3, 300), ('hora', 4, 400), ('hora', 5, 500),
    ('hora', 6, 600), ('hora', 7, 700), ('hora', 8, 800), ('hora', 24, 1500),
    ('litro-hora', 1, 20), ('litro-hora', 2, 45), ('litro-hora', 3, 50), ('litro-hora', 4, 70),
    ('litro-hora', 5, 80), ('litro-hora', 6, 90), ('litro-hora', 7, 100), ('litro-hora', 8, 120),
    ('litro-hora', 9, 140), ('litro-hora', 10, 160)
) as f (unidad, cantidad, precio) on f.unidad = t.unidad
where t.usa_tabulador
on conflict do nothing;

update public.tabulador_filas f
set precio_24h = h.precio_24h
from (
  values
    (1, 20, 480), (2, 45, 1080), (3, 50, 1700), (4, 70, 1680), (5, 80, 1920),
    (6, 90, 2160), (7, 100, 2400), (8, 120, 2880), (9, 140, 3360), (10, 160, 3840)
) as h (cantidad, precio, precio_24h), public.tarifas t
where t.id = f.tarifa_id and t.usa_tabulador and t.unidad = 'litro-hora'
  and f.cantidad = h.cantidad and f.precio = h.precio and f.precio_24h is null;

-- La habitación se cobra sola al dar de alta.
update public.tarifas set es_estancia = true
where zona_slug = 'hospitalizacion' and nombre = 'Uso de habitación (estancia hospitalaria)';
