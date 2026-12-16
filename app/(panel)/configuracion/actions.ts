"use server";

import { refresh } from "next/cache";
import { requerirSesion } from "@/lib/auth";
import { crearClienteSupabase } from "@/lib/supabase/server";
import { mensajeError } from "@/lib/vales";

export type EstadoAccion = { error: string | null; mensaje?: string };

const SOLO_DIRECCION = "Solo Dirección puede editar las cuentas.";

/** Cambia el nombre y el correo de inicio de sesión de una cuenta. Solo Dirección. */
export async function editarCuenta(
  _prev: EstadoAccion,
  formData: FormData,
): Promise<EstadoAccion> {
  const sesion = await requerirSesion();
  if (!sesion.direccion) return { error: SOLO_DIRECCION };

  const id = String(formData.get("id") ?? "");
  const nombre = String(formData.get("nombre") ?? "").trim();
  const correo = String(formData.get("correo") ?? "").trim().toLowerCase();

  if (!id) return { error: "Solicitud no válida." };
  if (!nombre) return { error: "Escribe el nombre de la cuenta." };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)) {
    return { error: "Escribe un correo válido, p. ej. quirofano@clinica.mx." };
  }

  const supabase = await crearClienteSupabase();
  const { error } = await supabase.rpc("editar_cuenta", {
    p_cuenta: id,
    p_nombre: nombre,
    p_correo: correo,
  });
  if (error) {
    if (error.code === "42501") return { error: SOLO_DIRECCION };
    if (error.code === "23505") return { error: "Ya hay otra cuenta con ese correo." };
    return { error: mensajeError(error) };
  }

  refresh();
  return { error: null, mensaje: `Cuenta actualizada: ${nombre}` };
}
