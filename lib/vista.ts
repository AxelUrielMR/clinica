import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { getSesion } from "./auth";

/**
 * Vista de Dirección: Dirección nunca sale de su sesión, pero puede ver el
 * panel como lo ve una zona. Solo filtra lo que se muestra; los permisos
 * siguen siendo los de Dirección. Las cuentas de zona no tienen vista.
 */

export const COOKIE_VISTA = "vista_zona";

export const SLUG_VALIDO = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** `slug` de la zona que Dirección está viendo, o null (todas las zonas). */
export const getVista = cache(async (): Promise<string | null> => {
  const sesion = await getSesion();
  if (!sesion?.direccion) return null;
  const valor = (await cookies()).get(COOKIE_VISTA)?.value ?? "";
  return SLUG_VALIDO.test(valor) ? valor : null;
});

/**
 * La zona con la que se filtra lo que la cuenta ve: la suya, o la de la
 * vista si es Dirección. null = todas.
 */
export async function zonaVisible() {
  const sesion = await getSesion();
  if (!sesion) return null;
  return sesion.direccion ? await getVista() : sesion.zona;
}
