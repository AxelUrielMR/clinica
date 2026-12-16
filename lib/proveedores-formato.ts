/** Tipos y cálculos de proveedores; sin "server-only": sirven en el cliente. */

import { normalizar } from "./texto";

export type Proveedor = {
  id: number;
  nombre: string;
  contacto: string;
  telefono: string;
  correo: string;
  /** Tiempo de entrega habitual en horas; null = sin dato */
  entrega_horas: number | null;
  /** 0 a 5; null = sin calificar */
  calificacion: number | null;
  notas: string;
  activo: boolean;
};

export type Cotizacion = {
  id: number;
  proveedor_id: number;
  producto: string;
  presentacion: string;
  unidad: string;
  precio: number;
  /** null = el tiempo habitual del proveedor */
  entrega_horas: number | null;
  /** YYYY-MM-DD */
  fecha: string;
  notas: string;
};

/** Las cotizaciones de un producto, de la más barata a la más cara. */
export type ProductoCotizado = {
  clave: string;
  producto: string;
  cotizaciones: Cotizacion[];
};

/** Las cotizaciones con el mismo nombre de producto (sin acentos ni mayúsculas) se comparan. */
export function claveProducto(producto: string) {
  return normalizar(producto).replace(/\s+/g, " ").trim();
}

/** Agrupa por producto y ordena por precio; productos en orden alfabético. */
export function agruparCotizaciones(cotizaciones: Cotizacion[]): ProductoCotizado[] {
  const grupos = new Map<string, ProductoCotizado>();
  for (const c of cotizaciones) {
    const clave = claveProducto(c.producto);
    const grupo = grupos.get(clave) ?? { clave, producto: c.producto, cotizaciones: [] };
    grupo.cotizaciones.push(c);
    grupos.set(clave, grupo);
  }
  return [...grupos.values()]
    .map((g) => ({
      ...g,
      cotizaciones: [...g.cotizaciones].sort((a, b) => Number(a.precio) - Number(b.precio)),
    }))
    .sort((a, b) => a.producto.localeCompare(b.producto, "es"));
}

/** Ahorro (%) de la cotización más barata frente a la más cara. */
export function ahorroPorcentaje(grupo: ProductoCotizado) {
  const precios = grupo.cotizaciones.map((c) => Number(c.precio));
  const max = Math.max(...precios);
  return max === 0 ? 0 : ((max - Math.min(...precios)) / max) * 100;
}

export const dineroMxn = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });
