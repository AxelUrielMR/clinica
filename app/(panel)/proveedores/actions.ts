"use server";

import { refresh } from "next/cache";
import { requerirSesion } from "@/lib/auth";
import { crearClienteSupabase } from "@/lib/supabase/server";
import { mensajeError } from "@/lib/vales";

export type EstadoAccion = { error: string | null; mensaje?: string };

const SOLO_DIRECCION = "Solo Dirección maneja proveedores y cotizaciones.";

function texto(formData: FormData, campo: string) {
  return String(formData.get(campo) ?? "").trim();
}

/** Entero ≥ 0; "" = null; inválido = undefined. */
function entero(valor: string) {
  if (valor === "") return null;
  return /^\d+$/.test(valor) ? Number(valor) : undefined;
}

/** Monto ≥ 0 con hasta 2 decimales; "" = null; inválido = undefined. */
function monto(valor: string) {
  if (valor === "") return null;
  const limpio = valor.replace(/[$\s,]/g, "");
  return /^\d+(\.\d{1,2})?$/.test(limpio) ? Number(limpio) : undefined;
}

function mensajeEscritura(error: { code?: string; message: string }) {
  if (error.code === "42501") return SOLO_DIRECCION;
  return mensajeError(error);
}

async function sesionDireccion() {
  const sesion = await requerirSesion();
  return sesion.direccion;
}

// Proveedores -----------------------------------------------------------------

/** Registra (sin `id`) o edita (con `id`) un proveedor. */
export async function guardarProveedor(
  _prev: EstadoAccion,
  formData: FormData,
): Promise<EstadoAccion> {
  if (!(await sesionDireccion())) return { error: SOLO_DIRECCION };

  const idTexto = texto(formData, "id");
  const id = idTexto ? Number(idTexto) : null;
  if (id !== null && !Number.isInteger(id)) return { error: "Solicitud no válida." };

  const nombre = texto(formData, "nombre");
  const entrega = entero(texto(formData, "entrega_horas"));
  const calificacionTexto = texto(formData, "calificacion");
  const calificacion = calificacionTexto === "" ? null : Number(calificacionTexto);
  const correo = texto(formData, "correo").toLowerCase();

  if (!nombre) return { error: "Escribe el nombre del proveedor." };
  if (entrega === undefined) return { error: "La entrega debe ser un número de horas, p. ej. 24." };
  if (calificacion !== null && !(calificacion >= 0 && calificacion <= 5)) {
    return { error: "La calificación va de 0 a 5." };
  }
  if (correo && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)) {
    return { error: "Escribe un correo válido o déjalo vacío." };
  }

  const datos = {
    nombre,
    contacto: texto(formData, "contacto"),
    telefono: texto(formData, "telefono"),
    correo,
    entrega_horas: entrega,
    calificacion: calificacion === null ? null : Math.round(calificacion * 10) / 10,
    notas: texto(formData, "notas"),
    // El formulario siempre trae la casilla: sin marcar no se envía
    activo: formData.get("activo") === "on",
  };

  const supabase = await crearClienteSupabase();
  if (id === null) {
    const { error } = await supabase.from("proveedores").insert(datos);
    if (error) {
      if (error.code === "23505") return { error: "Ya hay un proveedor con ese nombre." };
      return { error: mensajeEscritura(error) };
    }
  } else {
    const { data, error } = await supabase.from("proveedores").update(datos).eq("id", id).select("id");
    if (error) {
      if (error.code === "23505") return { error: "Ya hay un proveedor con ese nombre." };
      return { error: mensajeEscritura(error) };
    }
    if (!data.length) return { error: "No se encontró el proveedor." };
  }

  refresh();
  return { error: null, mensaje: id === null ? `Proveedor agregado: ${nombre}` : `Proveedor actualizado: ${nombre}` };
}

/** Elimina un proveedor y sus cotizaciones. */
export async function eliminarProveedor(
  _prev: EstadoAccion,
  formData: FormData,
): Promise<EstadoAccion> {
  if (!(await sesionDireccion())) return { error: SOLO_DIRECCION };
  const id = Number(formData.get("id"));
  if (!Number.isInteger(id)) return { error: "Solicitud no válida." };

  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase.from("proveedores").delete().eq("id", id).select("nombre");
  if (error) return { error: mensajeEscritura(error) };
  if (!data.length) return { error: "No se encontró el proveedor." };

  refresh();
  return { error: null, mensaje: `Proveedor eliminado: ${data[0].nombre}` };
}

// Cotizaciones ----------------------------------------------------------------

/** Registra (sin `id`) o edita (con `id`) una cotización. */
export async function guardarCotizacion(
  _prev: EstadoAccion,
  formData: FormData,
): Promise<EstadoAccion> {
  if (!(await sesionDireccion())) return { error: SOLO_DIRECCION };

  const idTexto = texto(formData, "id");
  const id = idTexto ? Number(idTexto) : null;
  if (id !== null && !Number.isInteger(id)) return { error: "Solicitud no válida." };

  const proveedorId = Number(texto(formData, "proveedor_id"));
  const producto = texto(formData, "producto").replace(/\s+/g, " ");
  const precio = monto(texto(formData, "precio"));
  const entrega = entero(texto(formData, "entrega_horas"));
  const fecha = texto(formData, "fecha");

  if (!Number.isInteger(proveedorId) || proveedorId <= 0) return { error: "Elige el proveedor." };
  if (!producto) return { error: "Escribe el producto." };
  if (precio === null || precio === undefined) {
    return { error: "El precio debe ser un monto, p. ej. 145.50." };
  }
  if (entrega === undefined) return { error: "La entrega debe ser un número de horas, p. ej. 48." };
  if (fecha && !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return { error: "La fecha no es válida." };

  const datos = {
    proveedor_id: proveedorId,
    producto,
    presentacion: texto(formData, "presentacion"),
    unidad: texto(formData, "unidad") || "pza",
    precio,
    entrega_horas: entrega,
    notas: texto(formData, "notas"),
    ...(fecha ? { fecha } : {}),
  };

  const supabase = await crearClienteSupabase();
  if (id === null) {
    const { error } = await supabase.from("cotizaciones").insert(datos);
    if (error) return { error: mensajeEscritura(error) };
  } else {
    const { data, error } = await supabase.from("cotizaciones").update(datos).eq("id", id).select("id");
    if (error) return { error: mensajeEscritura(error) };
    if (!data.length) return { error: "No se encontró la cotización." };
  }

  refresh();
  return { error: null, mensaje: id === null ? `Cotización agregada: ${producto}` : `Cotización actualizada: ${producto}` };
}

/** Elimina una cotización. */
export async function eliminarCotizacion(
  _prev: EstadoAccion,
  formData: FormData,
): Promise<EstadoAccion> {
  if (!(await sesionDireccion())) return { error: SOLO_DIRECCION };
  const id = Number(formData.get("id"));
  if (!Number.isInteger(id)) return { error: "Solicitud no válida." };

  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase.from("cotizaciones").delete().eq("id", id).select("producto");
  if (error) return { error: mensajeEscritura(error) };
  if (!data.length) return { error: "No se encontró la cotización." };

  refresh();
  return { error: null, mensaje: `Cotización eliminada: ${data[0].producto}` };
}
