import { useSyncExternalStore } from "react";
import type { InventoryItem } from "./inventory-data";

/**
 * Lo que se captura en pantalla (productos nuevos o importados) se guarda
 * en el navegador y se encima al inventario base por código. Sobrevive a
 * recargar, pero solo existe en este equipo mientras no haya backend.
 */

const KEY = "angeles:inventario:cambios";

let changes: InventoryItem[] | null = null;
let merged: {
  base: InventoryItem[];
  changes: InventoryItem[];
  items: InventoryItem[];
} | null = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function loadChanges() {
  if (changes === null) {
    try {
      changes = JSON.parse(localStorage.getItem(KEY) ?? "[]") as InventoryItem[];
    } catch {
      changes = [];
    }
  }
  return changes;
}

/** Productos nuevos primero; los del inventario base, con sus cambios. */
function snapshot(base: InventoryItem[]) {
  const local = loadChanges();
  if (merged?.base !== base || merged.changes !== local) {
    const changed = new Map(local.map((item) => [item.code, item]));
    const baseCodes = new Set(base.map((item) => item.code));
    merged = {
      base,
      changes: local,
      items: [
        ...local.filter((item) => !baseCodes.has(item.code)).reverse(),
        ...base.map((item) => changed.get(item.code) ?? item),
      ],
    };
  }
  return merged.items;
}

/** Agrega productos o reemplaza los que ya existen con el mismo código. */
export function saveInventoryItems(items: InventoryItem[]) {
  const byCode = new Map(loadChanges().map((item) => [item.code, item]));
  for (const item of items) byCode.set(item.code, item);
  changes = [...byCode.values()];
  try {
    localStorage.setItem(KEY, JSON.stringify(changes));
  } catch {
    // Sin espacio o sin permiso: el cambio queda solo en pantalla
  }
  listeners.forEach((listener) => listener());
}

export function useInventory(base: InventoryItem[]) {
  return useSyncExternalStore(
    subscribe,
    () => snapshot(base),
    () => base,
  );
}
