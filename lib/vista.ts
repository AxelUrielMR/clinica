import "server-only";
import { getSesion } from "./auth";

/**
 * La zona con la que se filtra lo que la cuenta ve: la suya. null = todas
 * (Dirección). No hay "ver como": cada zona se ve entrando con su cuenta.
 */
export async function zonaVisible() {
  const sesion = await getSesion();
  if (!sesion) return null;
  return sesion.direccion ? null : sesion.zona;
}
