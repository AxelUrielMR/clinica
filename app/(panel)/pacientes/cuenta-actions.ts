"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requerirSesion } from "@/lib/auth";
import { estanciasPorCobrar, insumosSinCargar, leerMovimientos } from "@/lib/cuentas";
import {
  calcularCuenta,
  momentoDesdeFormulario,
  redondear,
  totalesConEstancias,
  type EstanciaPorCobrar,
  type InsumoSinCargar,
} from "@/lib/cuentas-formato";
import { crearClienteSupabase } from "@/lib/supabase/server";
import { mensajeError } from "@/lib/vales";

export type EstadoAccion = { error: string | null; mensaje?: string };

function texto(formData: FormData, campo: string) {
  return String(formData.get(campo) ?? "").trim();
}

/** Id entero positivo, o null. */
function id(formData: FormData, campo: string) {
  const valor = texto(formData, campo);
  return /^\d+$/.test(valor) && Number.isSafeInteger(Number(valor)) ? Number(valor) : null;
}

/** Número > 0 con hasta 2 decimales, o null. */
function positivo(valor: string) {
  const limpio = valor.replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(limpio)) return null;
  const numero = Number(limpio);
  return numero > 0 ? numero : null;
}

/** Monto ≥ 0 con hasta 2 decimales; "" = null; inválido = undefined. */
function monto(valor: string) {
  if (valor === "") return null;
  const limpio = valor.replace(/[$\s,]/g, "");
  return /^\d+(\.\d{1,2})?$/.test(limpio) ? Number(limpio) : undefined;
}

/** Carga un producto del inventario a un paciente (descuenta existencia). */
export async function cargarInsumo(
  _prev: EstadoAccion,
  formData: FormData,
): Promise<EstadoAccion> {
  await requerirSesion();

  const paciente = id(formData, "paciente");
  const producto = id(formData, "producto");
  const cirugia = id(formData, "cirugia");
  const cantidadTexto = texto(formData, "cantidad");
  const precio = monto(texto(formData, "precio"));

  if (paciente === null) return { error: "Solicitud no válida." };
  if (producto === null) return { error: "Elige un producto de la lista." };
  if (!/^\d+$/.test(cantidadTexto) || Number(cantidadTexto) <= 0) {
    return { error: "La cantidad debe ser un número entero mayor que cero." };
  }
  if (precio === undefined) return { error: "El precio debe ser un monto, p. ej. 180." };

  const supabase = await crearClienteSupabase();
  const { error } = await supabase.rpc("cargar_insumo", {
    p_paciente: paciente,
    p_producto: producto,
    p_cantidad: Number(cantidadTexto),
    p_precio: precio,
    p_cirugia: cirugia,
    p_notas: texto(formData, "notas"),
  });
  if (error) return { error: mensajeError(error) };

  refresh();
  return { error: null, mensaje: "Cargo registrado." };
}

/**
 * Carga una tarifa de zona. Las tarifas por litro por hora se capturan como
 * litros por hora × horas; las demás, con su cantidad.
 */
export async function cargarTarifa(
  _prev: EstadoAccion,
  formData: FormData,
): Promise<EstadoAccion> {
  await requerirSesion();

  const paciente = id(formData, "paciente");
  const tarifa = id(formData, "tarifa");
  const cirugia = id(formData, "cirugia");
  if (paciente === null) return { error: "Solicitud no válida." };
  if (tarifa === null) return { error: "Elige el concepto." };

  let cantidad: number | null;
  let lph: number | null = null;
  let horas: number | null = null;
  let detalle = texto(formData, "detalle");
  const litros = texto(formData, "litros");
  if (litros) {
    lph = positivo(litros);
    horas = positivo(texto(formData, "horas"));
    if (lph === null) return { error: "Escribe los litros por hora, p. ej. 3." };
    if (horas === null) return { error: "Escribe las horas, p. ej. 1.5." };
    cantidad = redondear(lph * horas);
    detalle = `${lph} L/h × ${horas} h${detalle ? ` · ${detalle}` : ""}`;
  } else {
    cantidad = positivo(texto(formData, "cantidad"));
    if (cantidad === null) return { error: "La cantidad debe ser mayor que cero." };
  }

  const supabase = await crearClienteSupabase();
  const { error } = await supabase.rpc("cargar_tarifa", {
    p_paciente: paciente,
    p_tarifa: tarifa,
    p_cantidad: cantidad,
    p_detalle: detalle,
    p_cirugia: cirugia,
    // Los usa el tabulador de oxígeno
    p_litros: lph,
    p_horas: horas,
  });
  if (error) return { error: mensajeError(error) };

  refresh();
  return { error: null, mensaje: "Cargo registrado." };
}

/** Quita un cargo; si era del inventario, regresa la existencia. */
export async function eliminarCargo(
  _prev: EstadoAccion,
  formData: FormData,
): Promise<EstadoAccion> {
  await requerirSesion();

  const cargo = id(formData, "id");
  if (cargo === null) return { error: "Solicitud no válida." };

  const supabase = await crearClienteSupabase();
  const { error } = await supabase.rpc("eliminar_cargo", { p_id: cargo });
  if (error) return { error: mensajeError(error) };

  refresh();
  return { error: null, mensaje: "Cargo eliminado." };
}

/**
 * Pasa al paciente a otra zona a la hora indicada. La zona conserva su
 * expediente en solo lectura; vuelve al directorio con él elegido.
 */
export async function trasladarPaciente(
  _prev: EstadoAccion,
  formData: FormData,
): Promise<EstadoAccion> {
  const sesion = await requerirSesion();

  const paciente = id(formData, "paciente");
  const zona = texto(formData, "zona");
  const momento = momentoDesdeFormulario(texto(formData, "momento"));
  if (paciente === null) return { error: "Solicitud no válida." };
  if (!zona) return { error: "Elige la zona a la que pasa." };
  if (!momento) return { error: "Escribe la fecha y hora del traslado." };

  const supabase = await crearClienteSupabase();
  const { error } = await supabase.rpc("trasladar_paciente", {
    p_paciente: paciente,
    p_zona: zona,
    p_momento: momento,
  });
  if (error) return { error: mensajeError(error) };

  if (!sesion.direccion) redirect(`/pacientes?paciente=${paciente}`);
  refresh();
  return { error: null, mensaje: "Paciente trasladado." };
}

export type ResumenAlta = {
  estancias: EstanciaPorCobrar[];
  sinCargar: InsumoSinCargar[];
  /** Total con IVA de lo que ya está en la cuenta */
  registrado: number;
  /** Total con IVA si se cobran las estancias que faltan */
  conEstancia: number;
};

/** Cómo quedaría la cuenta si se da de alta a esa hora. Solo lee. */
export async function resumenAlta(
  paciente: number,
  momentoLocal: string,
): Promise<{ error: string } | { error: null; resumen: ResumenAlta }> {
  await requerirSesion();

  const momento = momentoDesdeFormulario(String(momentoLocal));
  if (!Number.isSafeInteger(paciente)) return { error: "Solicitud no válida." };
  if (!momento) return { error: "Escribe la fecha y hora del alta." };

  try {
    const [{ estancias, cargos }, porCobrar] = await Promise.all([
      leerMovimientos(paciente),
      estanciasPorCobrar(paciente, momento),
    ]);
    return {
      error: null,
      resumen: {
        estancias: porCobrar,
        sinCargar: await insumosSinCargar(paciente, cargos),
        registrado: calcularCuenta(estancias, cargos).totales.total,
        conEstancia: totalesConEstancias(estancias, cargos, porCobrar).total,
      },
    };
  } catch (error) {
    return { error: (error as Error).message };
  }
}

/** Cobra las estancias que faltaron en un alta ya dada. Solo Dirección. */
export async function cobrarEstancias(
  _prev: EstadoAccion,
  formData: FormData,
): Promise<EstadoAccion> {
  const sesion = await requerirSesion();
  if (!sesion.direccion) return { error: "Solo Dirección puede agregar cargos después del alta." };

  const paciente = id(formData, "paciente");
  if (paciente === null) return { error: "Solicitud no válida." };

  const supabase = await crearClienteSupabase();
  const { error } = await supabase.rpc("cobrar_estancias", { p_paciente: paciente });
  if (error) return { error: mensajeError(error) };

  refresh();
  return { error: null, mensaje: "Estancia cargada a la cuenta." };
}

/**
 * Da de alta al paciente a la hora indicada: cierra su estancia y, si se
 * pide, la cobra en la misma operación.
 */
export async function darAlta(
  _prev: EstadoAccion,
  formData: FormData,
): Promise<EstadoAccion> {
  await requerirSesion();

  const paciente = id(formData, "paciente");
  const momento = momentoDesdeFormulario(texto(formData, "momento"));
  if (paciente === null) return { error: "Solicitud no válida." };
  if (!momento) return { error: "Escribe la fecha y hora del alta." };

  const supabase = await crearClienteSupabase();
  const { error } = await supabase.rpc("dar_alta_paciente", {
    p_paciente: paciente,
    p_momento: momento,
    p_cobrar_estancia: formData.get("cobrar_estancia") === "on",
  });
  if (error) return { error: mensajeError(error) };

  refresh();
  return { error: null, mensaje: "Paciente dado de alta." };
}
