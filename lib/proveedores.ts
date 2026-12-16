import "server-only";
import { crearClienteSupabase } from "./supabase/server";
import type { Cotizacion, Proveedor } from "./proveedores-formato";
import { mensajeError } from "./vales";

/** Proveedores (RLS: solo Dirección), por nombre. */
export async function listarProveedores() {
  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase
    .from("proveedores")
    .select("id, nombre, contacto, telefono, correo, entrega_horas, calificacion, notas, activo")
    .order("nombre")
    .overrideTypes<Proveedor[], { merge: false }>();
  if (error) throw new Error(mensajeError(error));
  return data.map((p) => ({
    ...p,
    calificacion: p.calificacion === null ? null : Number(p.calificacion),
  }));
}

/** Todas las cotizaciones (RLS: solo Dirección). */
export async function listarCotizaciones() {
  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase
    .from("cotizaciones")
    .select("id, proveedor_id, producto, presentacion, unidad, precio, entrega_horas, fecha, notas")
    .order("producto")
    .overrideTypes<Cotizacion[], { merge: false }>();
  if (error) throw new Error(mensajeError(error));
  return data.map((c) => ({ ...c, precio: Number(c.precio) }));
}
