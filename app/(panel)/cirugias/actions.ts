"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requerirSesion } from "@/lib/auth";
import { momentoDesdeFormulario } from "@/lib/cuentas-formato";
import { crearClienteSupabase } from "@/lib/supabase/server";
import { mensajeError } from "@/lib/vales";

export type EstadoAccion = { error: string | null; mensaje?: string };

function texto(formData: FormData, campo: string) {
  return String(formData.get(campo) ?? "").trim();
}

/** Programa (sin `id`) o edita (con `id`) una cirugía con su personal. */
export async function guardarCirugia(
  _prev: EstadoAccion,
  formData: FormData,
): Promise<EstadoAccion> {
  await requerirSesion();

  const idTexto = texto(formData, "id");
  const id = idTexto ? Number(idTexto) : null;
  if (id !== null && !Number.isSafeInteger(id)) return { error: "Solicitud no válida." };

  const pacienteTexto = texto(formData, "paciente");
  const paciente = /^\d+$/.test(pacienteTexto) ? Number(pacienteTexto) : null;
  const procedimiento = texto(formData, "procedimiento");
  const fecha = texto(formData, "fecha");
  const hora = texto(formData, "hora");

  if (id === null && paciente === null) return { error: "Elige al paciente." };
  if (!procedimiento) return { error: "Escribe el procedimiento." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return { error: "Escribe la fecha de la cirugía." };
  if (hora && !/^\d{2}:\d{2}$/.test(hora)) return { error: "La hora no es válida." };

  const nombres = formData.getAll("personal_nombre").map((v) => String(v).trim());
  const roles = formData.getAll("personal_rol").map((v) => String(v).trim());
  const personal = nombres
    .map((nombre, i) => ({ nombre, rol: roles[i] ?? "" }))
    .filter((p) => p.nombre);

  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase.rpc("guardar_cirugia", {
    p_id: id,
    p_paciente: paciente,
    p_procedimiento: procedimiento,
    p_fecha: fecha,
    p_hora: hora || null,
    p_sala: texto(formData, "sala"),
    p_notas: texto(formData, "notas"),
    p_personal: personal,
  });
  if (error) return { error: mensajeError(error) };

  redirect(`/cirugias/${data as number}`);
}

/** Inicia, termina o cancela la cirugía a la hora indicada. */
export async function cambiarEstadoCirugia(
  _prev: EstadoAccion,
  formData: FormData,
): Promise<EstadoAccion> {
  await requerirSesion();

  const id = Number(formData.get("id"));
  const accion = texto(formData, "accion");
  if (!Number.isSafeInteger(id)) return { error: "Solicitud no válida." };
  if (!["iniciar", "terminar", "cancelar"].includes(accion)) {
    return { error: "Solicitud no válida." };
  }
  const momentoTexto = texto(formData, "momento");
  const momento = momentoTexto ? momentoDesdeFormulario(momentoTexto) : new Date().toISOString();
  if (!momento) return { error: "Escribe la fecha y hora." };

  const supabase = await crearClienteSupabase();
  const { error } = await supabase.rpc("cambiar_estado_cirugia", {
    p_id: id,
    p_accion: accion,
    p_momento: momento,
  });
  if (error) return { error: mensajeError(error) };

  refresh();
  const mensajes: Record<string, string> = {
    iniciar: "Cirugía iniciada.",
    terminar: "Cirugía terminada.",
    cancelar: "Cirugía cancelada.",
  };
  return { error: null, mensaje: mensajes[accion] };
}
