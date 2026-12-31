import "server-only";
import { crearClienteSupabase } from "./supabase/server";
import type { Paciente } from "./pacientes-formato";
import { mensajeError } from "./vales";

const COLUMNAS =
  "id, zona_slug, nombre, edad, sexo, tipo_sangre, expediente, medico, estado, ingreso, hora_ingreso, notas";

/**
 * Pacientes que la cuenta puede ver (RLS: Dirección todos, cada zona los que
 * tiene o tuvo), del ingreso más reciente al más antiguo. Con `zonaActual`,
 * solo los que están ahora en esa zona: a los trasladados no se les puede
 * cargar nada.
 */
export async function listarPacientes({ zonaActual }: { zonaActual?: string | null } = {}) {
  const supabase = await crearClienteSupabase();
  let consulta = supabase
    .from("pacientes")
    .select(COLUMNAS)
    .order("ingreso", { ascending: false })
    .order("id", { ascending: false })
    // Tope de filas de Supabase por consulta; la lupa busca entre estos
    .limit(1000);
  if (zonaActual) consulta = consulta.eq("zona_slug", zonaActual);
  const { data, error } = await consulta.overrideTypes<Paciente[], { merge: false }>();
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

/**
 * Para el Inicio: pacientes sin alta y los que ingresaron hoy (`hoy`,
 * YYYY-MM-DD). `zona` es la de la cuenta (null en Dirección) y deja fuera a
 * los que ya se trasladaron, que RLS sí deja ver.
 */
export async function resumenPacientes(hoy: string, zona: string | null) {
  const supabase = await crearClienteSupabase();
  let activos = supabase
    .from("pacientes")
    .select("id", { count: "exact", head: true })
    .neq("estado", "alta");
  let ingresosHoy = supabase
    .from("pacientes")
    .select("id", { count: "exact", head: true })
    .eq("ingreso", hoy);
  if (zona) {
    activos = activos.eq("zona_slug", zona);
    ingresosHoy = ingresosHoy.eq("zona_slug", zona);
  }
  const [a, h] = await Promise.all([activos, ingresosHoy]);
  if (a.error) throw new Error(mensajeError(a.error));
  if (h.error) throw new Error(mensajeError(h.error));
  return { activos: a.count ?? 0, ingresosHoy: h.count ?? 0 };
}
