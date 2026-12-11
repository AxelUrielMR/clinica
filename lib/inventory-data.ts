import inventoryJson from "@/data/inventario.json";

/**
 * Modelo del inventario. El estado de cada insumo no se guarda:
 * se calcula comparando el stock actual con el mínimo.
 */

/** Los tres tipos de insumo que maneja la clínica. */
export const INVENTORY_CATEGORIES = [
  "Medicamento",
  "Medicamento controlado",
  "Material",
] as const;

export type InventoryCategory = (typeof INVENTORY_CATEGORIES)[number];

export type InventoryItem = {
  /** Código interno, p. ej. "INS-0014" */
  code: string;
  name: string;
  category: InventoryCategory;
  stock: number;
  minimum: number;
  /** Unidad en plural abreviada: cajas, pzas, frascos… */
  unit: string;
  /** `slug` de la zona asignada; null = sin asignar */
  zoneSlug: string | null;
  /** Costo de compra en MXN */
  cost?: number;
  /** Precio de venta en MXN, sin IVA */
  price?: number;
};

export type StockStatus = "ok" | "bajo" | "critico";

/**
 * Bajo: por debajo del mínimo. Crítico: por debajo de la mitad del mínimo.
 */
export function stockStatus(item: Pick<InventoryItem, "stock" | "minimum">): StockStatus {
  if (item.stock >= item.minimum) return "ok";
  return item.stock < item.minimum / 2 ? "critico" : "bajo";
}

/**
 * Inventario base: `data/inventario.json` hace de base de datos local.
 * Lo que se captura en pantalla se guarda aparte, en el navegador.
 */
export const inventory = inventoryJson as InventoryItem[];

/** Insumos por debajo del mínimo, del más urgente al menos urgente. */
export function itemsBelowMinimum(items: InventoryItem[] = inventory) {
  return items
    .filter((item) => stockStatus(item) !== "ok")
    .sort((a, b) => a.stock / a.minimum - b.stock / b.minimum);
}
