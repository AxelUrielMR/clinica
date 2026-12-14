"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requerirSesion } from "@/lib/auth";
import { crearClienteSupabase } from "@/lib/supabase/server";
import { mensajeError, type ValeItem } from "@/lib/vales";

export type EstadoAccion = { error: string | null };

function texto(formData: FormData, campo: string) {
  return String(formData.get(campo) ?? "").trim();
}

/** Entero ≥ 0 escrito en un campo, o null si está vacío o no es válido. */
function entero(valor: FormDataEntryValue) {
  const limpio = String(valor).trim();
  if (!/^\d+$/.test(limpio)) return null;
  return Number(limpio);
}

export async function crearVale(
  _prev: EstadoAccion,
  formData: FormData,
): Promise<EstadoAccion> {
  await requerirSesion();

  const zona = texto(formData, "zona");
  const fecha = texto(formData, "fecha");
  const hora = texto(formData, "hora");
  const solicitante = texto(formData, "solicitante");
  const pacienteTexto = texto(formData, "paciente_id");
  const pacienteId = /^\d+$/.test(pacienteTexto) ? Number(pacienteTexto) : null;

  if (!zona) return { error: "Elige el área a surtir." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return { error: "Escribe la fecha." };
  if (!/^\d{2}:\d{2}$/.test(hora)) return { error: "Escribe la hora." };
  if (!solicitante) return { error: "Escribe el nombre de quien solicita." };

  const nombres = formData.getAll("item_nombre");
  const productos = formData.getAll("item_producto");
  const cantidades = formData.getAll("item_cantidad");
  const surtidos = formData.getAll("item_surtido");

  const items: ValeItem[] = [];
  for (let i = 0; i < nombres.length; i++) {
    const nombre = String(nombres[i]).trim();
    const cantidad = entero(cantidades[i] ?? "");
    const surtidoTexto = String(surtidos[i] ?? "").trim();
    const surtido = surtidoTexto ? entero(surtidoTexto) : null;
    const fila = `Renglón ${i + 1}`;

    if (!nombre) return { error: `${fila}: escribe el medicamento o material.` };
    if (!cantidad) return { error: `${fila}: la cantidad debe ser 1 o más.` };
    if (surtidoTexto && surtido === null) {
      return { error: `${fila}: lo surtido debe ser un número entero.` };
    }
    const productoTexto = String(productos[i] ?? "").trim();
    const producto_id = /^\d+$/.test(productoTexto) ? Number(productoTexto) : null;
    items.push({ nombre, cantidad, surtido, producto_id });
  }
  if (items.length === 0) {
    return { error: "Agrega al menos un medicamento o material." };
  }

  const supabase = await crearClienteSupabase();
  const { data: id, error } = await supabase.rpc("crear_vale", {
    p_zona: zona,
    p_fecha: fecha,
    p_hora: hora,
    p_solicitante: solicitante,
    p_cama: texto(formData, "cama"),
    p_paciente_id: pacienteId,
    p_quien_surte: texto(formData, "quien_surte"),
    p_supervisor_guardia: texto(formData, "supervisor_guardia"),
    p_supervisor_farmacia: texto(formData, "supervisor_farmacia"),
    p_observaciones: texto(formData, "observaciones"),
    p_items: items,
  });
  if (error) return { error: mensajeError(error) };

  redirect(`/inventario/pedidos/${id}`);
}

/** Dirección autoriza o rechaza un vale pendiente. */
export async function resolverVale(
  _prev: EstadoAccion,
  formData: FormData,
): Promise<EstadoAccion> {
  await requerirSesion();

  const id = Number(formData.get("id"));
  const decision = formData.get("decision");
  if (!Number.isInteger(id) || (decision !== "autorizado" && decision !== "rechazado")) {
    return { error: "Solicitud no válida." };
  }

  const supabase = await crearClienteSupabase();
  const { error } = await supabase.rpc("resolver_vale", {
    p_id: id,
    p_estado: decision,
    p_motivo: texto(formData, "motivo"),
  });
  if (error) return { error: mensajeError(error) };

  refresh();
  return { error: null };
}

/** La zona confirma que recibió el material de un vale autorizado. */
export async function confirmarRecibido(
  _prev: EstadoAccion,
  formData: FormData,
): Promise<EstadoAccion> {
  await requerirSesion();

  const id = Number(formData.get("id"));
  const supervisor = texto(formData, "supervisor_guardia");
  if (!Number.isInteger(id)) return { error: "Solicitud no válida." };
  if (!supervisor) return { error: "Escribe el nombre del supervisor de guardia." };

  // Cantidad recibida por renglón: campos "recibido_<orden>"
  const recibidos: { orden: number; cantidad: number }[] = [];
  for (const [campo, valor] of formData.entries()) {
    const coincide = /^recibido_(\d+)$/.exec(campo);
    if (!coincide) continue;
    const limpio = String(valor).trim();
    if (!/^\d+$/.test(limpio)) {
      return { error: `Renglón ${coincide[1]}: la cantidad recibida debe ser un número entero.` };
    }
    recibidos.push({ orden: Number(coincide[1]), cantidad: Number(limpio) });
  }

  const supabase = await crearClienteSupabase();
  const { error } = await supabase.rpc("confirmar_recibido", {
    p_id: id,
    p_supervisor_guardia: supervisor,
    p_recibidos: recibidos,
  });
  if (error) return { error: mensajeError(error) };

  refresh();
  return { error: null };
}
