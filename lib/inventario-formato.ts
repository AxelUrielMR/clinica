/**
 * Modelo del inventario (tabla `public.productos`). El estado de cada
 * producto no se guarda: se calcula comparando la existencia con el mínimo.
 */

/** Los tres tipos de insumo que maneja la clínica. */
export const CATEGORIAS = ["Medicamento", "Medicamento controlado", "Material"] as const;

export type Categoria = (typeof CATEGORIAS)[number];

export type Producto = {
  id: number;
  /** Código interno, p. ej. "INV-0014" */
  codigo: string;
  nombre: string;
  categoria: Categoria;
  existencia: number;
  minimo: number;
  /** Unidad en plural abreviada: cajas, pzas, frascos… */
  unidad: string;
  /** null = almacén general */
  zona_slug: string | null;
  /** Costo de compra en MXN; null = sin capturar */
  costo: number | null;
  /** Precio de venta en MXN sin IVA; null = sin capturar */
  precio: number | null;
};

/** Un renglón leído de un CSV, antes de guardarse. */
export type ProductoEntrada = Omit<Producto, "id" | "codigo"> & {
  /** "" = asignar código nuevo (o el del producto con el mismo nombre) */
  codigo: string;
};

export type EstadoStock = "ok" | "bajo" | "critico";

/** Bajo: por debajo del mínimo. Crítico: por debajo de la mitad del mínimo. */
export function estadoStock(p: Pick<Producto, "existencia" | "minimo">): EstadoStock {
  if (p.existencia >= p.minimo) return "ok";
  return p.existencia < p.minimo / 2 ? "critico" : "bajo";
}
