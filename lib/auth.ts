import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { crearClienteSupabase } from "./supabase/server";

/** Los valores del enum `public.rol` de la base de datos. */
export type Rol = "admin" | "medico" | "enfermeria" | "recepcion";

export const ROL_ETIQUETA: Record<Rol, string> = {
  admin: "Dirección",
  medico: "Médico",
  enfermeria: "Enfermería",
  recepcion: "Recepción",
};

export type Sesion = {
  id: string;
  correo: string;
  nombre: string;
  rol: Rol;
  /** `slug` de la zona de la cuenta; null = admin (todas las zonas) */
  zona: string | null;
};

type FilaPerfil = {
  correo: string;
  nombre: string;
  rol: Rol | null;
  zona_slug: string | null;
  activo: boolean;
};

/**
 * Por qué una cuenta con usuario válido no puede entrar todavía, o null si
 * puede. Las altas se completan a mano en Supabase (tabla `perfiles`).
 */
export function motivoSinAcceso(perfil: FilaPerfil | null) {
  if (!perfil || !perfil.activo) return "Esta cuenta está desactivada.";
  if (!perfil.rol) return "Esta cuenta todavía no tiene rol asignado.";
  if (perfil.rol !== "admin" && !perfil.zona_slug) {
    return "Esta cuenta todavía no tiene zona asignada.";
  }
  return null;
}

/** Lee el perfil de un usuario ya autenticado con ese cliente. */
export async function leerPerfil(
  supabase: Awaited<ReturnType<typeof crearClienteSupabase>>,
  id: string,
) {
  const { data } = await supabase
    .from("perfiles")
    .select("correo, nombre, rol, zona_slug, activo")
    .eq("id", id)
    .maybeSingle<FilaPerfil>();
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
    rol: perfil.rol!,
    zona: perfil.rol === "admin" ? null : perfil.zona_slug,
  };
});

/** Para páginas y Server Actions: la sesión o redirige a /login. */
export async function requerirSesion() {
  const sesion = await getSesion();
  if (!sesion) redirect("/login");
  return sesion;
}

/** Admin ve todas las zonas; las demás cuentas, solo la suya. */
export function puedeVerZona(sesion: Sesion, zona: string) {
  return sesion.rol === "admin" || sesion.zona === zona;
}

/** A dónde va la cuenta al entrar. */
export function inicioDe(sesion: Pick<Sesion, "rol" | "zona">) {
  return sesion.rol === "admin" || !sesion.zona ? "/" : `/zonas/${sesion.zona}`;
}
