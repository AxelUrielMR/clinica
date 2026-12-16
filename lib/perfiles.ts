import "server-only";
import { crearClienteSupabase } from "./supabase/server";
import { mensajeError } from "./vales";

/** Una cuenta del panel: de una zona o de Dirección. */
export type Perfil = {
  id: string;
  correo: string;
  nombre: string;
  direccion: boolean;
  zona_slug: string | null;
  activo: boolean;
};

/**
 * Las cuentas que ve la sesión: Dirección ve todas; una cuenta de zona,
 * solo la suya (RLS).
 */
export async function listarPerfiles() {
  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase
    .from("perfiles")
    .select("id, correo, nombre, direccion, zona_slug, activo")
    .order("direccion", { ascending: false })
    .order("nombre")
    .overrideTypes<Perfil[], { merge: false }>();
  if (error) throw new Error(mensajeError(error));
  return data;
}
