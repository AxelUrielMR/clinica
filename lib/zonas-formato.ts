import { ICON_NAMES, type IconName } from "@/components/ui/icon";

/** Íconos que se ofrecen al crear o editar una zona. */
export const ICONOS_ZONA: { icono: IconName; label: string }[] = [
  { icono: "surgical", label: "Cirugía" },
  { icono: "healing", label: "Curaciones" },
  { icono: "bed", label: "Hospitalización" },
  { icono: "child_care", label: "Pediatría" },
  { icono: "stethoscope", label: "Consulta" },
  { icono: "emergency", label: "Urgencias" },
  { icono: "monitor_heart", label: "Monitoreo" },
  { icono: "medical_services", label: "Servicios médicos" },
  { icono: "vaccines", label: "Vacunas" },
  { icono: "medication", label: "Farmacia" },
  { icono: "science", label: "Laboratorio" },
  { icono: "local_hospital", label: "Hospital" },
  { icono: "domain", label: "General" },
];

const ICONOS = new Set<string>(ICON_NAMES);

/** El ícono guardado, o uno genérico si no está en la lista de la fuente. */
export function iconoDeZona(icono: string): IconName {
  return ICONOS.has(icono) ? (icono as IconName) : "domain";
}
