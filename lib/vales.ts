import "server-only";
import { crearClienteSupabase } from "./supabase/server";

/** Los valores del enum `public.estado_vale`. */
export type EstadoVale = "pendiente" | "autorizado" | "rechazado";

export type ValeItem = {
  nombre: string;
  cantidad: number;
  /** null = sin capturar */
  surtido: number | null;
};

type Zona = { nombre: string; nombre_corto: string };

export type ValeResumen = {
  id: number;
  zona_slug: string;
  zona: Zona | null;
  /** YYYY-MM-DD */
  fecha: string;
  /** HH:MM:SS */
  hora: string;
  solicitante: string;
  cama: string;
  paciente: string;
  estado: EstadoVale;
  creado_en: string;
  recibido_en: string | null;
  items: { count: number }[];
};

export type Vale = Omit<ValeResumen, "items"> & {
  quien_surte: string;
  supervisor_guardia: string;
  supervisor_farmacia: string;
  observaciones: string;
  motivo_rechazo: string | null;
  resuelto_en: string | null;
  items: ValeItem[];
};

const COLUMNAS_RESUMEN =
  "id, zona_slug, zona:zonas(nombre, nombre_corto), fecha, hora, solicitante, cama, paciente, estado, creado_en, recibido_en, items:vale_items(count)";

/**
 * Vales que la cuenta puede ver (RLS: Dirección todos, cada zona los suyos),
 * del más reciente al más antiguo.
 */
export async function listarVales({
  estado,
  zona,
  limite = 200,
}: { estado?: EstadoVale; zona?: string; limite?: number } = {}) {
  const supabase = await crearClienteSupabase();
  let consulta = supabase
    .from("vales")
    .select(COLUMNAS_RESUMEN)
    .order("creado_en", { ascending: false })
    .limit(limite);
  if (estado) consulta = consulta.eq("estado", estado);
  if (zona) consulta = consulta.eq("zona_slug", zona);

  const { data, error } = await consulta.overrideTypes<ValeResumen[], { merge: false }>();
  if (error) throw new Error(mensajeError(error));
  return data;
}

/** El vale con sus insumos, o null si no existe o la cuenta no puede verlo. */
export async function leerVale(id: number) {
  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase
    .from("vales")
    .select(
      "*, zona:zonas(nombre, nombre_corto), items:vale_items(nombre, cantidad, surtido, orden)",
    )
    .eq("id", id)
    .order("orden", { referencedTable: "vale_items" })
    .maybeSingle<Vale>();
  if (error) throw new Error(mensajeError(error));
  return data;
}

export type Notificacion = {
  id: number;
  titulo: string;
  detalle: string;
  creado_en: string;
};

/**
 * Lo que la cuenta tiene que atender. Dirección: vales pendientes de
 * autorizar. Zona: vales autorizados por recibir y rechazos de la última
 * semana.
 */
export async function notificacionesDe(esDireccion: boolean): Promise<Notificacion[]> {
  const supabase = await crearClienteSupabase();
  const columnas =
    "id, estado, solicitante, creado_en, resuelto_en, zona:zonas(nombre_corto), items:vale_items(count)";
  type Fila = {
    id: number;
    estado: EstadoVale;
    solicitante: string;
    creado_en: string;
    resuelto_en: string | null;
    zona: { nombre_corto: string } | null;
    items: { count: number }[];
  };

  let consulta = supabase.from("vales").select(columnas).limit(20);
  if (esDireccion) {
    consulta = consulta.eq("estado", "pendiente").order("creado_en", { ascending: false });
  } else {
    const haceUnaSemana = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    consulta = consulta
      .or(
        `and(estado.eq.autorizado,recibido_en.is.null),and(estado.eq.rechazado,resuelto_en.gte.${haceUnaSemana})`,
      )
      .order("resuelto_en", { ascending: false });
  }

  const { data, error } = await consulta.overrideTypes<Fila[], { merge: false }>();
  if (error) throw new Error(mensajeError(error));

  return data.map((fila) => {
    const insumos = fila.items[0]?.count ?? 0;
    const cuantos = `${insumos} ${insumos === 1 ? "insumo" : "insumos"}`;
    if (esDireccion) {
      return {
        id: fila.id,
        titulo: `${fila.zona?.nombre_corto ?? "Una zona"} solicita ${cuantos}`,
        detalle: `Vale #${fila.id} · ${fila.solicitante}`,
        creado_en: fila.creado_en,
      };
    }
    return {
      id: fila.id,
      titulo:
        fila.estado === "autorizado"
          ? `Vale #${fila.id} autorizado`
          : `Vale #${fila.id} rechazado`,
      detalle:
        fila.estado === "autorizado"
          ? `Confirma cuando recibas el material (${cuantos})`
          : "Revisa el motivo en el vale",
      creado_en: fila.resuelto_en ?? fila.creado_en,
    };
  });
}

/** Zonas a las que la cuenta puede pedir insumos. */
export async function zonasParaVale() {
  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase
    .from("zonas")
    .select("slug, nombre")
    .order("orden")
    .overrideTypes<{ slug: string; nombre: string }[], { merge: false }>();
  if (error) throw new Error(mensajeError(error));
  return data;
}

/** Texto para el usuario a partir de un error de Supabase. */
export function mensajeError(error: { code?: string; message: string }) {
  // PGRST205 / 42P01: la tabla no existe todavía
  if (error.code === "PGRST205" || error.code === "42P01") {
    return "Falta aplicar las migraciones de la base de datos (supabase/migrations).";
  }
  return error.message;
}
