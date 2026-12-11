/**
 * Costos de uso por zona: lo que se le cobra al paciente por estar en la
 * zona o usar su equipo (no incluye insumos, que salen del inventario).
 * Los precios son de ejemplo hasta que la clínica capture los reales.
 */

export const COST_UNITS = [
  { value: "hora", label: "Por hora", suffix: "/ hora" },
  { value: "litro-hora", label: "Por litro por hora", suffix: "/ L por hora" },
  { value: "servicio", label: "Por servicio", suffix: "/ servicio" },
  { value: "pieza", label: "Por pieza", suffix: "/ pieza" },
] as const;

export type CostUnit = (typeof COST_UNITS)[number]["value"];

export type ZoneCost = {
  id: string;
  /** Concepto que aparece en la cuenta, p. ej. "Uso de oxígeno" */
  name: string;
  unit: CostUnit;
  /** Precio en MXN por unidad de cobro, sin impuestos */
  price: number;
};

const costs: Record<string, ZoneCost[]> = {
  quirofano: [
    { id: "q-sala", name: "Uso de sala quirúrgica", unit: "hora", price: 3500 },
    {
      id: "q-anestesia",
      name: "Uso de máquina de anestesia",
      unit: "hora",
      price: 1200,
    },
    { id: "q-oxigeno", name: "Uso de oxígeno", unit: "litro-hora", price: 45 },
    {
      id: "q-electro",
      name: "Uso de electrocauterio",
      unit: "hora",
      price: 800,
    },
    {
      id: "q-monitor",
      name: "Uso de monitor de signos vitales",
      unit: "hora",
      price: 350,
    },
  ],
  hospitalizacion: [
    {
      id: "h-habitacion",
      name: "Uso de habitación (estancia hospitalaria)",
      unit: "hora",
      price: 180,
    },
    { id: "h-oxigeno", name: "Uso de oxígeno", unit: "litro-hora", price: 45 },
    { id: "h-dieta-completa", name: "Dieta completa", unit: "servicio", price: 220 },
    { id: "h-dieta-blanda", name: "Dieta blanda", unit: "servicio", price: 190 },
    { id: "h-dieta-liquida", name: "Dieta líquida", unit: "servicio", price: 150 },
  ],
  pediatria: [
    { id: "p-casco", name: "Uso de casco cefálico", unit: "hora", price: 120 },
    { id: "p-oxigeno", name: "Uso de oxígeno", unit: "litro-hora", price: 45 },
    { id: "p-cuna", name: "Uso de cuna térmica", unit: "hora", price: 250 },
  ],
};

export function getZoneCosts(slug: string): ZoneCost[] {
  return costs[slug] ?? [];
}
