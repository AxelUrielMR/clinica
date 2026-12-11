import { useSyncExternalStore } from "react";

/**
 * Sesión de demostración: la zona con la que se "inició sesión" se guarda
 * en el navegador. Cadena vacía = Dirección (todas las zonas). No es
 * autenticación real: no hay contraseñas ni permisos mientras no haya backend.
 */

const KEY = "angeles:sesion-zona";

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function read() {
  try {
    return localStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

export function setSessionZone(slug: string) {
  try {
    if (slug) localStorage.setItem(KEY, slug);
    else localStorage.removeItem(KEY);
  } catch {
    // Sin permiso para guardar: la sesión no se recuerda
  }
  listeners.forEach((listener) => listener());
}

/** `slug` de la zona en sesión, o "" si es la Dirección. */
export function useSessionZone() {
  return useSyncExternalStore(subscribe, read, () => "");
}
