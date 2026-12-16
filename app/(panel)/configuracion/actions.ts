"use server";

import { refresh } from "next/cache";
import { requerirSesion } from "@/lib/auth";
import { adminConfigurado, crearClienteAdmin } from "@/lib/supabase/admin";
import { crearClienteSupabase } from "@/lib/supabase/server";
import { normalizar } from "@/lib/texto";
import { mensajeError } from "@/lib/vales";
import { ICONOS_ZONA } from "@/lib/zonas-formato";

export type EstadoAccion = { error: string | null; mensaje?: string };

const SOLO_DIRECCION = "Solo Dirección puede hacer cambios en Configuración.";
const SIN_LLAVE =
  "Falta la llave secreta de Supabase (SUPABASE_SECRET_KEY) en el servidor: agrégala en Vercel y vuelve a desplegar.";
const CORREO_VALIDO = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const CONTRASENA_MINIMA = 8;

function texto(formData: FormData, campo: string) {
  return String(formData.get(campo) ?? "").trim();
}

function mensajeEscritura(error: { code?: string; message: string }) {
  if (error.code === "42501") return SOLO_DIRECCION;
  if (error.code === "23505") return "Ya existe un registro con ese valor.";
  return mensajeError(error);
}

/** "direccion" o el slug de una zona, del select "Acceso". */
function leerAcceso(formData: FormData) {
  const acceso = texto(formData, "acceso");
  return { direccion: acceso === "direccion", zona: acceso === "direccion" ? null : acceso };
}

// Cuentas ---------------------------------------------------------------------

/** Da de alta una cuenta con correo, contraseña y acceso. Solo Dirección. */
export async function crearCuenta(
  _prev: EstadoAccion,
  formData: FormData,
): Promise<EstadoAccion> {
  const sesion = await requerirSesion();
  if (!sesion.direccion) return { error: SOLO_DIRECCION };
  if (!adminConfigurado()) return { error: SIN_LLAVE };

  const nombre = texto(formData, "nombre");
  const correo = texto(formData, "correo").toLowerCase();
  const contrasena = String(formData.get("contrasena") ?? "");
  const { direccion, zona } = leerAcceso(formData);

  if (!nombre) return { error: "Escribe el nombre de la cuenta." };
  if (!CORREO_VALIDO.test(correo)) return { error: "Escribe un correo válido." };
  if (contrasena.length < CONTRASENA_MINIMA) {
    return { error: `La contraseña debe tener al menos ${CONTRASENA_MINIMA} caracteres.` };
  }
  if (!direccion && !zona) return { error: "Elige la zona de la cuenta." };

  const admin = crearClienteAdmin();
  const { data, error } = await admin.auth.admin.createUser({
    email: correo,
    password: contrasena,
    email_confirm: true,
  });
  if (error || !data.user) {
    if (error?.code === "weak_password") return { error: "La contraseña es muy débil." };
    if (error?.code === "email_exists" || error?.code === "user_already_exists") {
      return { error: "Ya hay una cuenta con ese correo." };
    }
    return { error: error?.message ?? "No se pudo crear la cuenta." };
  }

  // El trigger ya creó el perfil vacío: se completa con la sesión de Dirección
  const supabase = await crearClienteSupabase();
  const { error: errorPerfil } = await supabase.rpc("configurar_cuenta", {
    p_cuenta: data.user.id,
    p_nombre: nombre,
    p_direccion: direccion,
    p_zona: zona,
    p_activo: true,
  });
  if (errorPerfil) {
    // Sin perfil completo la cuenta no sirve: se deshace el alta
    await admin.auth.admin.deleteUser(data.user.id);
    return { error: mensajeEscritura(errorPerfil) };
  }

  refresh();
  return { error: null, mensaje: `Cuenta creada: ${nombre}` };
}

/**
 * Cambia nombre, correo, acceso y, si se escribe, la contraseña de una
 * cuenta. Solo Dirección.
 */
export async function editarCuenta(
  _prev: EstadoAccion,
  formData: FormData,
): Promise<EstadoAccion> {
  const sesion = await requerirSesion();
  if (!sesion.direccion) return { error: SOLO_DIRECCION };

  const id = texto(formData, "id");
  const nombre = texto(formData, "nombre");
  const correo = texto(formData, "correo").toLowerCase();
  const contrasena = String(formData.get("contrasena") ?? "");
  const activo = formData.get("activo") !== "false";
  const { direccion, zona } = leerAcceso(formData);

  if (!id) return { error: "Solicitud no válida." };
  if (!nombre) return { error: "Escribe el nombre de la cuenta." };
  if (!CORREO_VALIDO.test(correo)) return { error: "Escribe un correo válido." };
  if (!direccion && !zona) return { error: "Elige la zona de la cuenta." };
  if (contrasena && contrasena.length < CONTRASENA_MINIMA) {
    return { error: `La contraseña debe tener al menos ${CONTRASENA_MINIMA} caracteres.` };
  }
  if (contrasena && !adminConfigurado()) return { error: SIN_LLAVE };

  const supabase = await crearClienteSupabase();
  const { error: errorAcceso } = await supabase.rpc("configurar_cuenta", {
    p_cuenta: id,
    p_nombre: nombre,
    p_direccion: direccion,
    p_zona: zona,
    p_activo: activo,
  });
  if (errorAcceso) return { error: mensajeEscritura(errorAcceso) };

  const { error: errorCorreo } = await supabase.rpc("editar_cuenta", {
    p_cuenta: id,
    p_nombre: nombre,
    p_correo: correo,
  });
  if (errorCorreo) {
    if (errorCorreo.code === "23505") return { error: "Ya hay otra cuenta con ese correo." };
    return { error: mensajeEscritura(errorCorreo) };
  }

  if (contrasena) {
    const { error } = await crearClienteAdmin().auth.admin.updateUserById(id, {
      password: contrasena,
    });
    if (error) {
      return {
        error: `Se guardaron los datos, pero no la contraseña: ${
          error.code === "weak_password" ? "es muy débil." : error.message
        }`,
      };
    }
  }

  refresh();
  return {
    error: null,
    mensaje: contrasena ? `Cuenta y contraseña actualizadas: ${nombre}` : `Cuenta actualizada: ${nombre}`,
  };
}

/** Activa o desactiva una cuenta. Una cuenta desactivada no puede entrar. */
export async function cambiarActivoCuenta(
  _prev: EstadoAccion,
  formData: FormData,
): Promise<EstadoAccion> {
  const sesion = await requerirSesion();
  if (!sesion.direccion) return { error: SOLO_DIRECCION };

  const id = texto(formData, "id");
  const activo = formData.get("activo") === "true";
  if (!id) return { error: "Solicitud no válida." };

  const supabase = await crearClienteSupabase();
  const { data: perfil, error: errorLeer } = await supabase
    .from("perfiles")
    .select("nombre, correo, direccion, zona_slug")
    .eq("id", id)
    .maybeSingle<{ nombre: string; correo: string; direccion: boolean; zona_slug: string | null }>();
  if (errorLeer) return { error: mensajeEscritura(errorLeer) };
  if (!perfil) return { error: "No se encontró la cuenta." };

  const { error } = await supabase.rpc("configurar_cuenta", {
    p_cuenta: id,
    p_nombre: perfil.nombre || perfil.correo,
    p_direccion: perfil.direccion,
    p_zona: perfil.zona_slug,
    p_activo: activo,
  });
  if (error) return { error: mensajeEscritura(error) };

  // Además se cierra su sesión en Supabase, si hay llave secreta
  if (adminConfigurado()) {
    await crearClienteAdmin().auth.admin.updateUserById(id, {
      ban_duration: activo ? "none" : "876000h",
    });
  }

  refresh();
  const nombre = perfil.nombre || perfil.correo;
  return { error: null, mensaje: activo ? `Cuenta reactivada: ${nombre}` : `Cuenta desactivada: ${nombre}` };
}

// Zonas -----------------------------------------------------------------------

/** "Central de enfermería (Pediatría)" → "central-de-enfermeria-pediatria". */
function slugDe(nombre: string) {
  return normalizar(nombre)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
    .replace(/-+$/g, "");
}

const ICONOS_VALIDOS = new Set<string>(ICONOS_ZONA.map((i) => i.icono));

/** Agrega (sin `slug`) o edita (con `slug`) una zona. Solo Dirección. */
export async function guardarZona(
  _prev: EstadoAccion,
  formData: FormData,
): Promise<EstadoAccion> {
  const sesion = await requerirSesion();
  if (!sesion.direccion) return { error: SOLO_DIRECCION };

  const slugActual = texto(formData, "slug");
  const nombre = texto(formData, "nombre");
  const nombreCorto = texto(formData, "nombre_corto") || nombre;
  const icono = texto(formData, "icono");
  const ordenTexto = texto(formData, "orden");
  const orden = ordenTexto === "" ? 0 : Number(ordenTexto);

  if (!nombre) return { error: "Escribe el nombre de la zona." };
  if (!ICONOS_VALIDOS.has(icono)) return { error: "Elige un ícono." };
  if (!Number.isInteger(orden) || orden < 0) {
    return { error: "El orden debe ser un número entero, p. ej. 6." };
  }

  const datos = { nombre, nombre_corto: nombreCorto, icono, orden };
  const supabase = await crearClienteSupabase();

  if (slugActual) {
    const { data, error } = await supabase
      .from("zonas")
      .update(datos)
      .eq("slug", slugActual)
      .select("slug");
    if (error) return { error: mensajeEscritura(error) };
    if (!data.length) return { error: "No se encontró la zona." };
  } else {
    const slug = slugDe(nombre);
    if (!slug) return { error: "El nombre de la zona necesita letras o números." };
    const { error } = await supabase.from("zonas").insert({ ...datos, slug });
    if (error) {
      if (error.code === "23505") return { error: "Ya hay una zona con ese nombre." };
      return { error: mensajeEscritura(error) };
    }
  }

  refresh();
  return { error: null, mensaje: slugActual ? `Zona actualizada: ${nombre}` : `Zona agregada: ${nombre}` };
}

/** Elimina una zona que nada usa todavía. Solo Dirección. */
export async function eliminarZona(
  _prev: EstadoAccion,
  formData: FormData,
): Promise<EstadoAccion> {
  const sesion = await requerirSesion();
  if (!sesion.direccion) return { error: SOLO_DIRECCION };

  const slug = texto(formData, "slug");
  if (!slug) return { error: "Solicitud no válida." };

  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase.from("zonas").delete().eq("slug", slug).select("nombre");
  if (error) {
    // 23503: la usan cuentas, pacientes, productos, pedidos o tarifas
    if (error.code === "23503") {
      return {
        error:
          "No se puede eliminar: la zona ya tiene cuentas, pacientes, productos, pedidos o costos. Muévelos a otra zona primero.",
      };
    }
    return { error: mensajeEscritura(error) };
  }
  if (!data.length) return { error: "No se encontró la zona." };

  refresh();
  return { error: null, mensaje: `Zona eliminada: ${data[0].nombre}` };
}
