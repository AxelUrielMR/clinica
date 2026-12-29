"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requerirSesion } from "@/lib/auth";
import { leerPaciente } from "@/lib/pacientes";
import { ESTADO_PACIENTE, SEXOS, TIPOS_SANGRE } from "@/lib/pacientes-formato";
import { crearClienteSupabase } from "@/lib/supabase/server";
import { mensajeError } from "@/lib/vales";

export type EstadoAccion = { error: string | null };

function texto(formData: FormData, campo: string) {
  return String(formData.get(campo) ?? "").trim();
}

/**
 * Registra (sin `id`) o edita (con `id`) un paciente. La zona de una cuenta
 * de zona sale de la sesión, nunca del formulario; solo Dirección la elige.
 */
export async function guardarPaciente(
  _prev: EstadoAccion,
  formData: FormData,
): Promise<EstadoAccion> {
  const sesion = await requerirSesion();

  const idTexto = texto(formData, "id");
  const id = idTexto ? Number(idTexto) : null;
  if (id !== null && !Number.isInteger(id)) return { error: "Solicitud no válida." };

  const nombre = texto(formData, "nombre");
  const edadTexto = texto(formData, "edad");
  const edad = Number(edadTexto);
  const sexo = texto(formData, "sexo");
  const tipoSangre = texto(formData, "tipo_sangre");
  const estado = texto(formData, "estado");
  const ingreso = texto(formData, "ingreso");
  const horaIngreso = texto(formData, "hora_ingreso");

  if (!nombre) return { error: "Escribe el nombre del paciente." };
  if (!/^\d{1,3}$/.test(edadTexto) || edad > 130) {
    return { error: "La edad debe ser un número entre 0 y 130." };
  }
  if (sexo && !(SEXOS as readonly string[]).includes(sexo)) return { error: "Elige el sexo." };
  if (tipoSangre && !(TIPOS_SANGRE as readonly string[]).includes(tipoSangre)) {
    return { error: "Elige el tipo de sangre." };
  }
  if (!(estado in ESTADO_PACIENTE)) return { error: "Elige el estado." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ingreso)) return { error: "Escribe la fecha de ingreso." };
  if (!/^\d{2}:\d{2}$/.test(horaIngreso)) return { error: "Escribe la hora de ingreso." };

  // El alta se da desde el expediente, donde se revisa la cuenta y se cobra
  // la estancia; por aquí la cuenta final quedaría incompleta.
  if (id !== null && estado === "alta") {
    const actual = await leerPaciente(id).catch(() => null);
    if (!actual) return { error: "No se encontró el paciente o no es de tu zona." };
    if (actual.estado !== "alta") {
      return { error: "Para dar de alta usa el botón “Dar de alta” del expediente." };
    }
  }

  const datos: Record<string, string | number> = {
    nombre,
    edad,
    sexo,
    tipo_sangre: tipoSangre,
    expediente: texto(formData, "expediente"),
    medico: texto(formData, "medico"),
    estado,
    ingreso,
    hora_ingreso: horaIngreso,
    notas: texto(formData, "notas"),
  };

  if (sesion.direccion) {
    const zona = texto(formData, "zona");
    if (!zona) return { error: "Elige la zona." };
    datos.zona_slug = zona;
  } else if (id === null) {
    // Al editar no se toca: la cuenta de zona no puede moverlo
    datos.zona_slug = sesion.zona!;
  }

  const supabase = await crearClienteSupabase();
  let guardado: number;
  if (id === null) {
    const { data, error } = await supabase
      .from("pacientes")
      .insert(datos)
      .select("id")
      .single<{ id: number }>();
    if (error) return { error: mensajeError(error) };
    guardado = data.id;
  } else {
    // Sin permiso, RLS no devuelve error: simplemente no actualiza nada
    const { data, error } = await supabase
      .from("pacientes")
      .update(datos)
      .eq("id", id)
      .select("id");
    if (error) return { error: mensajeError(error) };
    if (!data.length) return { error: "No se encontró el paciente o no es de tu zona." };
    guardado = id;
  }

  redirect(`/pacientes?paciente=${guardado}`);
}

export async function eliminarPaciente(
  _prev: EstadoAccion,
  formData: FormData,
): Promise<EstadoAccion> {
  await requerirSesion();

  const id = Number(formData.get("id"));
  if (!Number.isInteger(id)) return { error: "Solicitud no válida." };

  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase.from("pacientes").delete().eq("id", id).select("id");
  if (error) return { error: mensajeError(error) };
  if (!data.length) return { error: "No se encontró el paciente o no es de tu zona." };

  refresh();
  return { error: null };
}
