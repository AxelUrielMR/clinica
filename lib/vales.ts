import "server-only";
import { cache } from "react";
import { crearClienteSupabase } from "./supabase/server";

/** Los valores del enum `public.estado_vale`. */
export type EstadoVale = "pendiente" | "autorizado" | "rechazado";

export type ValeItem = {
  nombre: string;
  cantidad: number;
  /** null = sin capturar */
  surtido: number | null;
  /** Producto del inventario; null = escrito a mano */
  producto_id: number | null;
};

/** Renglón guardado de un pedido. */
export type ValeRenglon = ValeItem & {
  orden: number;
  /** Ya se cargó al paciente (aunque después se haya quitado el cargo) */
  cargado: boolean;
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
  /** Expediente del paciente; null = sin paciente o escrito a mano */
  paciente_id: number | null;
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
  items: ValeRenglon[];
};

const COLUMNAS_RESUMEN =
  "id, zona_slug, zona:zonas(nombre, nombre_corto), fecha, hora, solicitante, cama, paciente, paciente_id, estado, creado_en, recibido_en, items:vale_items(count)";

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

/** Una página de vales (desde 1) y cuántos hay en total con ese filtro. */
export async function paginaDeVales({
  estado,
  pagina,
  porPagina,
}: {
  estado?: EstadoVale;
  pagina: number;
  porPagina: number;
}) {
  const supabase = await crearClienteSupabase();
  const desde = (pagina - 1) * porPagina;
  let consulta = supabase
    .from("vales")
    .select(COLUMNAS_RESUMEN, { count: "exact" })
    .order("creado_en", { ascending: false })
    .range(desde, desde + porPagina - 1);
  if (estado) consulta = consulta.eq("estado", estado);

  const { data, error, count } = await consulta.overrideTypes<ValeResumen[], { merge: false }>();
  // PGRST103: la página pedida ya no existe (p. ej. tras borrar)
  if (error?.code === "PGRST103") return { vales: [], total: count ?? 0 };
  if (error) throw new Error(mensajeError(error));
  return { vales: data, total: count ?? data.length };
}

/** El vale con sus insumos, o null si no existe o la cuenta no puede verlo. */
export async function leerVale(id: number) {
  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase
    .from("vales")
    .select(
      "*, zona:zonas(nombre, nombre_corto), items:vale_items(nombre, cantidad, surtido, producto_id, orden, cargado)",
    )
    .eq("id", id)
    .order("orden", { referencedTable: "vale_items" })
    .maybeSingle<Vale>();
  if (error) throw new Error(mensajeError(error));
  return data;
}

/** Lo que se movería del almacén general a la zona al recibir un renglón. */
export type MovimientoPedido = {
  orden: number;
  nombre: string;
  unidad: string;
  pedido: number;
  /** null = sin capturar */
  surtido: number | null;
  /** null = escrito a mano: no mueve existencias */
  producto_id: number | null;
  /** Producto del almacén general; null = no está ahí */
  origen_id: number | null;
  origen_existencia: number | null;
  /** Producto de la zona; null = se crea al recibir */
  destino_id: number | null;
  destino_existencia: number | null;
};

/** Movimientos de existencias que haría recibir el pedido. */
export async function movimientosPedido(id: number) {
  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase.rpc("movimientos_pedido", { p_id: id });
  if (error) throw new Error(mensajeError(error));
  return (data ?? []) as unknown as MovimientoPedido[];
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
export const notificacionesDe = cache(async function notificacionesDe(
  esDireccion: boolean,
): Promise<Notificacion[]> {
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
        detalle: `Pedido #${fila.id} · ${fila.solicitante}`,
        creado_en: fila.creado_en,
      };
    }
    return {
      id: fila.id,
      titulo:
        fila.estado === "autorizado"
          ? `Pedido #${fila.id} autorizado`
          : `Pedido #${fila.id} rechazado`,
      detalle:
        fila.estado === "autorizado"
          ? `Confirma cuando recibas el material (${cuantos})`
          : "Revisa el motivo en el pedido",
      creado_en: fila.resuelto_en ?? fila.creado_en,
    };
  });
});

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
  // PGRST205 / 42P01: la tabla no existe todavía; PGRST202: la función
  // tampoco; 42703 / PGRST200: falta una columna o relación
  if (["PGRST205", "42P01", "PGRST202", "42703", "PGRST200"].includes(error.code ?? "")) {
    return "Falta aplicar las migraciones de la base de datos (supabase/migrations).";
  }
  return error.message;
}
