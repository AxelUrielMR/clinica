import type { IconName } from "@/components/ui/icon";
import { itemsBelowMinimum, stockStatus } from "./inventory-data";

/**
 * Datos de ejemplo del panel. Todavía no hay backend: cuando exista,
 * estas constantes se reemplazan por consultas con la misma forma.
 */

export type Zone = {
  /** Identificador en la URL: /zonas/[zona] */
  slug: string;
  name: string;
  /** Nombre corto para filtros y tablas */
  shortName: string;
  icon: IconName;
  manager: string;
  /** Acción principal del detalle, p. ej. "Programar cirugía" */
  scheduleLabel?: string;
};

export type StockSeverity = "critico" | "bajo";

export type StockAlert = {
  item: string;
  zone: string;
  remaining: number;
  unit: string;
  minimum: number;
  severity: StockSeverity;
};

export const unreadNotifications = 3;

export const activePatients = { count: 48, deltaVsYesterday: 4 };

export const estimatedSavingsMxn = 38450;

export const zones: Zone[] = [
  {
    slug: "quirofano",
    name: "Quirófano",
    shortName: "Quirófano",
    icon: "surgical",
    manager: "Dr. Alejandro Vega",
    scheduleLabel: "Programar cirugía",
  },
  {
    slug: "sala-de-curaciones",
    name: "Sala de curaciones",
    shortName: "Curaciones",
    icon: "healing",
    manager: "Enf. Sofía Hernández",
  },
  {
    slug: "hospitalizacion",
    name: "Central de enfermería (Hospitalización)",
    shortName: "Hospitalización",
    icon: "bed",
    manager: "Enf. Mariana López",
  },
  {
    slug: "pediatria",
    name: "Central de enfermería (Pediatría)",
    shortName: "Pediatría",
    icon: "child_care",
    manager: "Enf. Gabriela Torres",
  },
  {
    slug: "consultorio",
    name: "Consultorio",
    shortName: "Consultorio",
    icon: "stethoscope",
    manager: "Dr. Carlos Ramírez",
  },
];

const belowMinimum = itemsBelowMinimum();

/** Total de insumos por debajo del mínimo (sale del inventario). */
export const stockAlertCount = belowMinimum.length;

/** Los insumos más urgentes, para el resumen de Inicio. */
export const stockAlerts: StockAlert[] = belowMinimum.slice(0, 4).map((item) => ({
  item: item.name,
  zone: zones.find((zone) => zone.slug === item.zoneSlug)?.shortName ?? "—",
  remaining: item.stock,
  unit: item.unit,
  minimum: item.minimum,
  severity: stockStatus(item) === "critico" ? "critico" : "bajo",
}));

