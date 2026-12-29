/**
 * Qué rutas abre cada cuenta. Lo usan el proxy (bloquea) y el menú (oculta),
 * así que no lleva "server-only".
 *
 * Dirección entra a todo. Una cuenta de zona solo a su zona y a los módulos
 * que se limitan a sus datos; Quirófano además a Cirugías.
 */

/** Módulos que una zona ve, limitados a sus propios datos. */
export const MODULOS_DE_ZONA = ["/inventario", "/pacientes"];

/** Lleva Cirugías y los tabuladores por ml (medicamento controlado). */
export const QUIROFANO = "quirofano";

function dentroDe(pathname: string, ruta: string) {
  return pathname === ruta || pathname.startsWith(`${ruta}/`);
}

/** Módulos de una zona además de su página: Quirófano lleva Cirugías. */
export function modulosDeZona(zona: string) {
  return zona === QUIROFANO ? [...MODULOS_DE_ZONA, "/cirugias"] : MODULOS_DE_ZONA;
}

/** La cuenta de esa zona puede abrir la ruta. */
export function zonaPuedeAbrir(zona: string, pathname: string) {
  return (
    dentroDe(pathname, `/zonas/${zona}`) ||
    modulosDeZona(zona).some((ruta) => dentroDe(pathname, ruta))
  );
}
