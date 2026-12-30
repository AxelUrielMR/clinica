import "server-only";
import type {
  Cargo,
  Cirugia,
  Estancia,
  EstanciaPorCobrar,
  InsumoCargo,
  InsumoSinCargar,
  Tarifa,
} from "./cuentas-formato";
import { requerirSesion } from "./auth";
import type { EstadoPaciente } from "./pacientes-formato";
import { crearClienteSupabase } from "./supabase/server";
import { normalizar } from "./texto";
import { mensajeError } from "./vales";

const COLUMNAS_TARIFA = "id, zona_slug, nombre, unidad, precio, costo, lleva_iva, usa_tabulador, es_estancia, tabulador:tabulador_filas(cantidad, precio, precio_24h)";
const COLUMNAS_ESTANCIA = "id, paciente_id, zona_slug, entrada, salida";
const COLUMNAS_CARGO =
  "id, paciente_id, estancia_id, zona_slug, cirugia_id, producto_id, tarifa_id, categoria, concepto, detalle, cantidad, unidad, precio_unitario, lleva_iva, importe, notas, momento";
const COLUMNAS_CIRUGIA =
  "id, paciente_id, zona_slug, procedimiento, fecha, hora, sala, inicio, fin, estado, notas, personal:cirugia_personal(nombre, rol, orden), paciente:pacientes(nombre, edad, expediente)";

/** Tarifas que la cuenta ve (RLS), de una zona o de todas. */
export async function listarTarifas(zona?: string) {
  const supabase = await crearClienteSupabase();
  let consulta = supabase
    .from("tarifas")
    .select(COLUMNAS_TARIFA)
    .order("zona_slug")
    .order("orden")
    .order("id");
  if (zona) consulta = consulta.eq("zona_slug", zona);
  const { data, error } = await consulta.overrideTypes<Tarifa[], { merge: false }>();
  if (error) throw new Error(mensajeError(error));
  return data.map((tarifa) => ({
    ...tarifa,
    tabulador: [...tarifa.tabulador].sort((a, b) => a.cantidad - b.cantidad),
  }));
}

/** Estancias y cargos de un paciente, en orden. */
export async function leerMovimientos(pacienteId: number) {
  const supabase = await crearClienteSupabase();
  const [estancias, cargos] = await Promise.all([
    supabase
      .from("estancias")
      .select(COLUMNAS_ESTANCIA)
      .eq("paciente_id", pacienteId)
      .order("entrada")
      .order("id")
      .overrideTypes<Estancia[], { merge: false }>(),
    supabase
      .from("cargos")
      .select(COLUMNAS_CARGO)
      .eq("paciente_id", pacienteId)
      .order("momento")
      .order("id")
      .range(0, 4999)
      .overrideTypes<Cargo[], { merge: false }>(),
  ]);
  if (estancias.error) throw new Error(mensajeError(estancias.error));
  if (cargos.error) throw new Error(mensajeError(cargos.error));
  return { estancias: estancias.data, cargos: cargos.data };
}

/**
 * Lo que cuesta el tiempo del paciente en las zonas que cobran estancia. La
 * estancia abierta se calcula hasta `momento` (o ahora).
 */
export async function estanciasPorCobrar(pacienteId: number, momento?: string) {
  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase.rpc("estancias_por_cobrar", {
    p_paciente: pacienteId,
    p_momento: momento ?? null,
  });
  if (error) throw new Error(mensajeError(error));
  return (data ?? []) as unknown as EstanciaPorCobrar[];
}

/**
 * Lo que se recibió en pedidos para el paciente y no está en su cuenta (por
 * nombre y cantidad). Los pedidos se cargan solos; aquí queda lo que no se
 * pudo (sin precio o escrito a mano) y los pedidos anteriores a ese cambio.
 * Es un aviso, porque pudo no usarse. Una zona solo ve sus pedidos (RLS); Dirección, todos.
 */
export async function insumosSinCargar(pacienteId: number, cargos: Cargo[]) {
  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase
    .from("vales")
    .select("items:vale_items(nombre, surtido)")
    .eq("paciente_id", pacienteId)
    .not("recibido_en", "is", null)
    .overrideTypes<
      { items: { nombre: string; surtido: number | null }[] }[],
      { merge: false }
    >();
  if (error) throw new Error(mensajeError(error));

  const faltan = new Map<string, InsumoSinCargar>();
  for (const { nombre, surtido } of data.flatMap((vale) => vale.items)) {
    const clave = normalizar(nombre.trim());
    const previo = faltan.get(clave);
    faltan.set(clave, { nombre, cantidad: (previo?.cantidad ?? 0) + (surtido ?? 0) });
  }
  for (const cargo of cargos) {
    const fila = faltan.get(normalizar(cargo.concepto.trim()));
    if (fila) fila.cantidad -= Number(cargo.cantidad);
  }
  return [...faltan.values()].filter((fila) => fila.cantidad > 0);
}

/**
 * Productos que se pueden cargar a mano: cada cuenta, solo los de su stock.
 * Una zona, los suyos (lo demás lo pide); Dirección, los del almacén general.
 */
export async function insumosParaCargo() {
  const { zona } = await requerirSesion();
  const supabase = await crearClienteSupabase();
  const todos = supabase.rpc("insumos_para_cargo");
  const { data, error } = await (
    zona === null ? todos.is("zona_slug", null) : todos.eq("zona_slug", zona)
  ).range(0, 4999);
  if (error) throw new Error(mensajeError(error));
  return (data ?? []) as unknown as InsumoCargo[];
}

/**
 * Productos que se pueden pedir: solo los del almacén general, para todas las
 * zonas. Con el stock de la zona incluido, cada producto saldría dos veces.
 */
export async function insumosParaPedido() {
  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase
    .rpc("insumos_para_cargo")
    .is("zona_slug", null)
    .range(0, 4999);
  if (error) throw new Error(mensajeError(error));
  return (data ?? []) as unknown as InsumoCargo[];
}

type FilaCirugia = Omit<Cirugia, "personal"> & {
  personal: (Cirugia["personal"][number] & { orden: number })[];
};

function limpiarCirugia(fila: FilaCirugia): Cirugia {
  return {
    ...fila,
    personal: [...fila.personal]
      .sort((a, b) => a.orden - b.orden)
      .map(({ nombre, rol }) => ({ nombre, rol })),
  };
}

/**
 * Cirugías visibles: de una zona, de un paciente o desde una fecha. Con
 * `desde`, de la más próxima a la más lejana; si no, la más reciente primero.
 */
export async function listarCirugias({
  zona,
  paciente,
  desde,
  limite = 200,
}: { zona?: string; paciente?: number; desde?: string; limite?: number } = {}) {
  const supabase = await crearClienteSupabase();
  let consulta = supabase
    .from("cirugias")
    .select(COLUMNAS_CIRUGIA)
    .order("fecha", { ascending: Boolean(desde) })
    .order("hora", { ascending: true, nullsFirst: false })
    .order("id", { ascending: false })
    .limit(limite);
  if (zona) consulta = consulta.eq("zona_slug", zona);
  if (paciente) consulta = consulta.eq("paciente_id", paciente);
  if (desde) consulta = consulta.gte("fecha", desde);
  const { data, error } = await consulta.overrideTypes<FilaCirugia[], { merge: false }>();
  if (error) throw new Error(mensajeError(error));
  return data.map(limpiarCirugia);
}

/** La cirugía, o null si no existe o la cuenta no puede verla. */
export async function leerCirugia(id: number) {
  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase
    .from("cirugias")
    .select(COLUMNAS_CIRUGIA)
    .eq("id", id)
    .maybeSingle<FilaCirugia>();
  if (error) throw new Error(mensajeError(error));
  return data ? limpiarCirugia(data) : null;
}

/** Cargos hechos en una cirugía. */
export async function cargosDeCirugia(id: number) {
  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase
    .from("cargos")
    .select(COLUMNAS_CARGO)
    .eq("cirugia_id", id)
    .order("momento")
    .order("id")
    .overrideTypes<Cargo[], { merge: false }>();
  if (error) throw new Error(mensajeError(error));
  return data;
}

export type PacienteEnZona = {
  estancia_id: number;
  entrada: string;
  paciente: {
    id: number;
    nombre: string;
    edad: number;
    medico: string;
    estado: EstadoPaciente;
  } | null;
};

/** Pacientes que están ahora en la zona, con su hora de entrada. */
export async function pacientesEnZona(zona: string) {
  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase
    .from("estancias")
    .select("estancia_id:id, entrada, paciente:pacientes(id, nombre, edad, medico, estado)")
    .eq("zona_slug", zona)
    .is("salida", null)
    .order("entrada")
    .overrideTypes<PacienteEnZona[], { merge: false }>();
  if (error) throw new Error(mensajeError(error));
  // Sin paciente visible = RLS lo oculta
  return data.filter((fila) => fila.paciente !== null);
}

/** Cargos de la zona desde una marca de tiempo (p. ej. el inicio del día). */
export async function cargosDeZonaDesde(zona: string, desde: string) {
  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase
    .from("cargos")
    .select(COLUMNAS_CARGO)
    .eq("zona_slug", zona)
    .gte("momento", desde)
    .order("momento", { ascending: false })
    .limit(50)
    .overrideTypes<Cargo[], { merge: false }>();
  if (error) throw new Error(mensajeError(error));
  return data;
}
