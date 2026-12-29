"use server";

import { refresh } from "next/cache";
import { requerirSesion } from "@/lib/auth";
import { normalize } from "@/lib/inventory-csv";
import { CATEGORIAS, type ProductoEntrada } from "@/lib/inventario-formato";
import { crearClienteSupabase } from "@/lib/supabase/server";
import { mensajeError } from "@/lib/vales";

export type EstadoAccion = { error: string | null; mensaje?: string };

function texto(formData: FormData, campo: string) {
  return String(formData.get(campo) ?? "").trim();
}

/** Entero ≥ 0, o null si no es válido. */
function entero(valor: string) {
  return /^\d+$/.test(valor) ? Number(valor) : null;
}

/** Monto ≥ 0 con hasta 2 decimales; "" = null; inválido = undefined. */
function monto(valor: string) {
  if (valor === "") return null;
  const limpio = valor.replace(/[$\s,]/g, "");
  return /^\d+(\.\d{1,2})?$/.test(limpio) ? Number(limpio) : undefined;
}

/** Mensaje claro cuando RLS rechaza la escritura. */
function mensajeEscritura(error: { code?: string; message: string }) {
  if (error.code === "42501") return "Ese producto es del stock de otra área: solo esa área lo modifica.";
  if (error.code === "23505") return "Ya existe un producto con ese código.";
  if (error.code === "23514" && error.message.includes("maximo_desde_minimo")) {
    return "El mínimo queda por encima del stock máximo del producto.";
  }
  return mensajeError(error);
}

/**
 * Registra (sin `id`) o edita (con `id`) un producto. Cada cuenta solo
 * modifica su inventario: Dirección el almacén general (zona null) y cada
 * zona el suyo. RLS lo exige también en la base.
 */
export async function guardarProducto(
  _prev: EstadoAccion,
  formData: FormData,
): Promise<EstadoAccion> {
  const sesion = await requerirSesion();

  const idTexto = texto(formData, "id");
  const id = idTexto ? Number(idTexto) : null;
  if (id !== null && !Number.isInteger(id)) return { error: "Solicitud no válida." };

  const nombre = texto(formData, "nombre");
  const categoria = texto(formData, "categoria");
  const existencia = entero(texto(formData, "existencia"));
  const minimo = entero(texto(formData, "minimo"));
  const maximoTexto = texto(formData, "maximo");
  const maximo = maximoTexto === "" ? null : entero(maximoTexto);
  const unidad = texto(formData, "unidad") || "pzas";
  const costo = monto(texto(formData, "costo"));
  const precio = monto(texto(formData, "precio"));

  if (!nombre) return { error: "Escribe el nombre del producto." };
  if (!(CATEGORIAS as readonly string[]).includes(categoria)) {
    return { error: "Elige la categoría." };
  }
  if (existencia === null) return { error: "La existencia debe ser un número entero." };
  if (minimo === null) return { error: "El mínimo debe ser un número entero." };
  if (maximoTexto && (maximo === null || maximo < Math.max(minimo, 1))) {
    return { error: "El máximo debe ser un número entero, mayor que cero y no menor que el mínimo." };
  }
  if (costo === undefined) return { error: "El costo debe ser un monto, p. ej. 125.50." };
  if (precio === undefined) return { error: "El precio debe ser un monto, p. ej. 180." };

  const datos: Record<string, string | number | null> = {
    nombre,
    categoria,
    existencia,
    minimo,
    maximo,
    unidad,
    costo,
    precio,
  };
  // Nadie mueve un producto de área, así que al editar no se toca
  if (id === null) datos.zona_slug = sesion.zona;

  const supabase = await crearClienteSupabase();
  if (id === null) {
    const { error } = await supabase.from("productos").insert(datos);
    if (error) return { error: mensajeEscritura(error) };
  } else {
    // Sin permiso, RLS no devuelve error: simplemente no actualiza nada
    const { data, error } = await supabase
      .from("productos")
      .update(datos)
      .eq("id", id)
      .select("id");
    if (error) return { error: mensajeEscritura(error) };
    if (!data.length) return { error: "No se encontró el producto o no es de tu zona." };
  }

  refresh();
  return {
    error: null,
    mensaje: id === null ? `Producto registrado: ${nombre}` : `Producto actualizado: ${nombre}`,
  };
}

export async function eliminarProducto(
  _prev: EstadoAccion,
  formData: FormData,
): Promise<EstadoAccion> {
  await requerirSesion();

  const id = Number(formData.get("id"));
  if (!Number.isInteger(id)) return { error: "Solicitud no válida." };

  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase
    .from("productos")
    .delete()
    .eq("id", id)
    .select("nombre");
  if (error) return { error: mensajeEscritura(error) };
  if (!data.length) return { error: "No se encontró el producto o no es de tu zona." };

  refresh();
  return { error: null, mensaje: `Producto eliminado: ${data[0].nombre}` };
}

/**
 * Guarda lo leído de un CSV. Mismo código (o, sin código, mismo nombre que
 * un producto de su inventario) = se actualiza; lo demás se agrega con código
 * nuevo. Dirección solo importa al almacén general: las filas que el CSV
 * asigna a una zona se omiten.
 */
export async function importarProductos(filas: ProductoEntrada[]): Promise<EstadoAccion> {
  const sesion = await requerirSesion();

  if (!Array.isArray(filas) || filas.length === 0) {
    return { error: "El CSV no trae productos válidos." };
  }
  if (filas.length > 5000) return { error: "El CSV trae más de 5000 productos." };

  const limpias: ProductoEntrada[] = [];
  let deZonas = 0;
  for (const [i, f] of filas.entries()) {
    const nombre = String(f?.nombre ?? "").trim();
    const valido =
      nombre &&
      (CATEGORIAS as readonly string[]).includes(f.categoria) &&
      Number.isInteger(f.existencia) && f.existencia >= 0 &&
      Number.isInteger(f.minimo) && f.minimo >= 0 &&
      (f.costo === null || (Number.isFinite(f.costo) && f.costo >= 0)) &&
      (f.precio === null || (Number.isFinite(f.precio) && f.precio >= 0));
    if (!valido) return { error: `La fila ${i + 2} del CSV no es válida.` };
    if (sesion.direccion && f.zona_slug) {
      deZonas += 1;
      continue;
    }
    limpias.push({
      codigo: String(f.codigo ?? "").trim(),
      nombre,
      categoria: f.categoria,
      existencia: f.existencia,
      minimo: f.minimo,
      unidad: String(f.unidad ?? "").trim() || "pzas",
      zona_slug: sesion.zona,
      costo: f.costo === null ? null : Math.round(f.costo * 100) / 100,
      precio: f.precio === null ? null : Math.round(f.precio * 100) / 100,
    });
  }

  if (limpias.length === 0) {
    return { error: "Todas las filas son de zonas: cada área importa su propio stock." };
  }

  const supabase = await crearClienteSupabase();

  // Sin código: el del producto con el mismo nombre en este inventario, si lo
  // hay. Dirección también lee los de las zonas, que no se deben tocar.
  if (limpias.some((f) => !f.codigo)) {
    const propios = supabase.from("productos").select("codigo, nombre");
    const { data, error } = await (
      sesion.zona === null ? propios.is("zona_slug", null) : propios.eq("zona_slug", sesion.zona)
    )
      .range(0, 4999)
      .overrideTypes<{ codigo: string; nombre: string }[], { merge: false }>();
    if (error) return { error: mensajeError(error) };
    const codigoPorNombre = new Map(data.map((p) => [normalize(p.nombre), p.codigo]));
    for (const f of limpias) {
      if (!f.codigo) f.codigo = codigoPorNombre.get(normalize(f.nombre)) ?? "";
    }
  }

  // Si el CSV repite un código, gana la última fila
  const conCodigo = [
    ...new Map(limpias.filter((f) => f.codigo).map((f) => [f.codigo, f])).values(),
  ];
  // Sin la columna codigo, para que la base de datos use su valor por defecto
  const nuevos = limpias
    .filter((f) => !f.codigo)
    .map((f) => {
      const resto: Partial<ProductoEntrada> = { ...f };
      delete resto.codigo;
      return resto;
    });

  if (conCodigo.length) {
    const { error } = await supabase
      .from("productos")
      .upsert(conCodigo, { onConflict: "codigo" });
    if (error) return { error: mensajeEscritura(error) };
  }
  if (nuevos.length) {
    // La base de datos les asigna el siguiente código
    const { error } = await supabase.from("productos").insert(nuevos);
    if (error) return { error: mensajeEscritura(error) };
  }

  refresh();
  const n = limpias.length;
  const omitidas = deZonas
    ? ` · ${deZonas} ${deZonas === 1 ? "fila de zona omitida" : "filas de zonas omitidas"}`
    : "";
  return {
    error: null,
    mensaje: `${n} ${n === 1 ? "producto importado" : "productos importados"}${omitidas}`,
  };
}
