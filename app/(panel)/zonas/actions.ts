"use server";

import { refresh } from "next/cache";
import { requerirSesion } from "@/lib/auth";
import { UNIDAD_TARIFA, type UnidadTarifa } from "@/lib/cuentas-formato";
import { crearClienteSupabase } from "@/lib/supabase/server";
import { mensajeError } from "@/lib/vales";

export type EstadoAccion = { error: string | null; mensaje?: string };

function texto(formData: FormData, campo: string) {
  return String(formData.get(campo) ?? "").trim();
}

/** Monto ≥ 0 con hasta 2 decimales; "" = null; inválido = undefined. */
function monto(valor: string) {
  if (valor === "") return null;
  const limpio = valor.replace(/[$\s,]/g, "");
  return /^\d+(\.\d{1,2})?$/.test(limpio) ? Number(limpio) : undefined;
}

function mensajeEscritura(error: { code?: string; message: string }) {
  if (error.code === "42501") return "Solo Dirección puede cambiar las tarifas.";
  if (error.code === "23505") return "Esta zona ya tiene un concepto con ese nombre.";
  return mensajeError(error);
}

/** Registra (sin `id`) o edita (con `id`) una tarifa. Solo Dirección. */
export async function guardarTarifa(
  _prev: EstadoAccion,
  formData: FormData,
): Promise<EstadoAccion> {
  const sesion = await requerirSesion();
  if (!sesion.direccion) return { error: "Solo Dirección puede cambiar las tarifas." };

  const idTexto = texto(formData, "id");
  const id = idTexto ? Number(idTexto) : null;
  if (id !== null && !Number.isInteger(id)) return { error: "Solicitud no válida." };

  const zona = texto(formData, "zona");
  const nombre = texto(formData, "nombre");
  const unidad = texto(formData, "unidad") as UnidadTarifa;
  const precio = monto(texto(formData, "precio"));
  const costo = monto(texto(formData, "costo"));

  if (!nombre) return { error: "Escribe el concepto." };
  if (!UNIDAD_TARIFA.has(unidad)) return { error: "Elige cómo se cobra." };
  if (precio === null || precio === undefined) {
    return { error: "El precio debe ser un monto, p. ej. 1200." };
  }
  if (costo === undefined) return { error: "El costo debe ser un monto, p. ej. 80." };

  const datos = {
    nombre,
    unidad,
    precio,
    costo,
    lleva_iva: formData.get("lleva_iva") === "on",
  };

  const supabase = await crearClienteSupabase();
  if (id === null) {
    if (!zona) return { error: "Solicitud no válida." };
    const { error } = await supabase.from("tarifas").insert({ ...datos, zona_slug: zona });
    if (error) return { error: mensajeEscritura(error) };
  } else {
    const { data, error } = await supabase
      .from("tarifas")
      .update(datos)
      .eq("id", id)
      .select("id");
    if (error) return { error: mensajeEscritura(error) };
    if (!data.length) return { error: "No se encontró la tarifa." };
  }

  refresh();
  return {
    error: null,
    mensaje: id === null ? `Costo agregado: ${nombre}` : `Costo actualizado: ${nombre}`,
  };
}

/** Elimina una tarifa. Los cargos ya hechos conservan su concepto y precio. */
export async function eliminarTarifa(
  _prev: EstadoAccion,
  formData: FormData,
): Promise<EstadoAccion> {
  const sesion = await requerirSesion();
  if (!sesion.direccion) return { error: "Solo Dirección puede cambiar las tarifas." };

  const id = Number(formData.get("id"));
  if (!Number.isInteger(id)) return { error: "Solicitud no válida." };

  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase.from("tarifas").delete().eq("id", id).select("nombre");
  if (error) return { error: mensajeEscritura(error) };
  if (!data.length) return { error: "No se encontró la tarifa." };

  refresh();
  return { error: null, mensaje: `Costo eliminado: ${data[0].nombre}` };
}
