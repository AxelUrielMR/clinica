import "server-only";
import { crearClienteSupabase } from "./supabase/server";
import type { Paciente } from "./pacientes-formato";
import { mensajeError } from "./vales";

const COLUMNAS =
  "id, zona_slug, nombre, edad, sexo, tipo_sangre, expediente, medico, estado, ingreso, hora_ingreso, notas";

/**
 * Pacientes que la cuenta puede ver (RLS: Dirección todos, cada zona los
 * suyos), del ingreso más reciente al más antiguo.
 */
export async function listarPacientes() {
  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase
    .from("pacientes")
    .select(COLUMNAS)
    .order("ingreso", { ascending: false })
    .order("id", { ascending: false })
    .limit(500)
    .overrideTypes<Paciente[], { merge: false }>();
  if (error) throw new Error(mensajeError(error));
  return data;
}

/** El paciente, o null si no existe o la cuenta no puede verlo. */
export async function leerPaciente(id: number) {
  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase
    .from("pacientes")
    .select(COLUMNAS)
    .eq("id", id)
    .maybeSingle<Paciente>();
  if (error) throw new Error(mensajeError(error));
  return data;
}
