import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { crearClienteSupabase } from "./supabase/server";

/**
 * El acceso es por zona, no por roles: cada cuenta es de una zona, salvo la
 * de Dirección, que es general y ve todas.
 */
export type Sesion = {
  id: string;
  correo: string;
  nombre: string;
  /** Cuenta general de Dirección: ve todas las zonas */
  direccion: boolean;
  /** `slug` de la zona de la cuenta; null = Dirección */
  zona: string | null;
};

type FilaPerfil = {
  correo: string;
  nombre: string;
  direccion: boolean;
  zona_slug: string | null;
  activo: boolean;
};

/**
 * Por qué una cuenta con usuario válido no puede entrar todavía, o null si
 * puede. Las altas se completan a mano en Supabase (tabla `perfiles`).
 */
export function motivoSinAcceso(perfil: FilaPerfil | null) {
  if (!perfil || !perfil.activo) return "Esta cuenta está desactivada.";
  if (!perfil.direccion && !perfil.zona_slug) {
    return "Esta cuenta todavía no tiene zona asignada.";
  }
  return null;
}

/** Lee el perfil de un usuario ya autenticado con ese cliente. */
export async function leerPerfil(
  supabase: Awaited<ReturnType<typeof crearClienteSupabase>>,
  id: string,
) {
  const { data, error } = await supabase
    .from("perfiles")
    .select("correo, nombre, direccion, zona_slug, activo")
    .eq("id", id)
    .maybeSingle<FilaPerfil>();
  // Sin esto, un permiso faltante se ve como "cuenta desactivada".
  if (error) console.error("No se pudo leer el perfil:", error.code, error.message);
  return data;
}

/**
 * La cuenta en sesión, o null si no hay sesión o la cuenta no tiene acceso.
 * Se lee una vez por petición.
 */
export const getSesion = cache(async (): Promise<Sesion | null> => {
  const supabase = await crearClienteSupabase();
  const { data } = await supabase.auth.getClaims();
  const id = data?.claims?.sub;
  if (!id) return null;

  const perfil = await leerPerfil(supabase, id);
  if (!perfil || motivoSinAcceso(perfil)) return null;

  return {
    id,
    correo: perfil.correo,
    nombre: perfil.nombre || perfil.correo,
    direccion: perfil.direccion,
    zona: perfil.direccion ? null : perfil.zona_slug,
  };
});

/** Para páginas y Server Actions: la sesión o redirige a /login. */
export async function requerirSesion() {
  const sesion = await getSesion();
  if (!sesion) redirect("/login");
  return sesion;
}

/** Dirección ve todas las zonas; cada cuenta de zona, solo la suya. */
export function puedeVerZona(sesion: Sesion, zona: string) {
  return sesion.direccion || sesion.zona === zona;
}

/**
 * El paciente ya no está en la zona de la cuenta: conserva su expediente, en
 * solo lectura y con lo de su zona.
 */
export function yaSeTraslado(sesion: Sesion, paciente: { zona_slug: string }) {
  return !puedeVerZona(sesion, paciente.zona_slug);
}

/** A dónde va la cuenta al entrar. */
export function inicioDe(sesion: Pick<Sesion, "direccion" | "zona">) {
  return sesion.direccion || !sesion.zona ? "/" : `/zonas/${sesion.zona}`;
}
