import "server-only";
import { cache } from "react";
import type { Producto } from "./inventario-formato";
import { crearClienteSupabase } from "./supabase/server";
import { mensajeError } from "./vales";

export const COLUMNAS_PRODUCTO =
  "id, codigo, nombre, categoria, existencia, minimo, unidad, zona_slug, costo, precio";

/**
 * Productos que la cuenta puede ver (RLS: Dirección todo el inventario,
 * cada zona el suyo), por nombre.
 */
export async function listarProductos() {
  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase
    .from("productos")
    .select(COLUMNAS_PRODUCTO)
    .order("nombre")
    .order("id")
    // PostgREST corta en 1000 filas por defecto
    .range(0, 4999)
    .overrideTypes<Producto[], { merge: false }>();
  if (error) throw new Error(mensajeError(error));
  return data;
}

/**
 * Productos visibles por debajo del mínimo, del más urgente al menos
 * urgente. Se lee una vez por petición (Inicio y el menú lo comparten).
 */
export const productosBajoMinimo = cache(async () => {
  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase
    .rpc("productos_bajo_minimo")
    .select(COLUMNAS_PRODUCTO)
    .range(0, 4999);
  if (error) throw new Error(mensajeError(error));
  // Sin tipos generados, el cliente no sabe que la función devuelve filas
  return (data ?? []) as unknown as Producto[];
});

/** Nombres de todo el inventario, para sugerir al llenar un vale. */
export async function nombresInsumos() {
  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase
    .rpc("nombres_insumos")
    .range(0, 4999);
  if (error) throw new Error(mensajeError(error));
  return ((data ?? []) as unknown as { nombre: string }[]).map((fila) => fila.nombre);
}
