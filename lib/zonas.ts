import "server-only";
import { cache } from "react";
import { crearClienteSupabase } from "./supabase/server";
import { mensajeError } from "./vales";

export type Zona = {
  slug: string;
  nombre: string;
  nombre_corto: string;
  /** Nombre del ícono de Material Symbols; ver `iconoDeZona` */
  icono: string;
  /** Acción principal del detalle, p. ej. "Programar cirugía" */
  etiqueta_agenda: string | null;
  orden: number;
};

/** Todas las zonas, en el orden del panel. Se lee una vez por petición. */
export const listarZonas = cache(async () => {
  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase
    .from("zonas")
    .select("slug, nombre, nombre_corto, icono, etiqueta_agenda, orden")
    .order("orden")
    .order("nombre")
    .overrideTypes<Zona[], { merge: false }>();
  if (error) throw new Error(mensajeError(error));
  return data;
});
