import "server-only";
import { crearClienteSupabase } from "./supabase/server";
import { mensajeError } from "./vales";

export type Zona = { slug: string; nombre: string; nombre_corto: string };

/** Todas las zonas, en el orden del panel. */
export async function listarZonas() {
  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase
    .from("zonas")
    .select("slug, nombre, nombre_corto")
    .order("orden")
    .overrideTypes<Zona[], { merge: false }>();
  if (error) throw new Error(mensajeError(error));
  return data;
}
