"use client";

import { useState } from "react";

/** Registros por página en las tablas del panel. */
export const POR_PAGINA = 25;

export type Paginacion = {
  pagina: number;
  totalPaginas: number;
  /** Total de registros que se paginan (ya filtrados) */
  total: number;
  /** Posición del primero y del último que se muestran, desde 1; 0 si no hay */
  desde: number;
  hasta: number;
  irA: (pagina: number) => void;
};

/**
 * Pagina `items` en el navegador. Vuelve a la página 1 cuando cambia
 * `reinicio` (p. ej. los filtros o la búsqueda).
 */
export function usePaginacion<T>(items: T[], reinicio = "") {
  const [estado, setEstado] = useState({ pagina: 1, reinicio });
  // Ajuste durante el render: evita un render con la página vieja
  if (estado.reinicio !== reinicio) setEstado({ pagina: 1, reinicio });

  const totalPaginas = Math.max(1, Math.ceil(items.length / POR_PAGINA));
  const pagina = Math.min(estado.reinicio === reinicio ? estado.pagina : 1, totalPaginas);
  const inicio = (pagina - 1) * POR_PAGINA;
  const visibles = items.slice(inicio, inicio + POR_PAGINA);

  const paginacion: Paginacion = {
    pagina,
    totalPaginas,
    total: items.length,
    desde: visibles.length ? inicio + 1 : 0,
    hasta: inicio + visibles.length,
    irA: (nueva) =>
      setEstado({ pagina: Math.min(Math.max(1, nueva), totalPaginas), reinicio }),
  };
  return [visibles, paginacion] as const;
}

/** "Mostrando 26–50 de 120 pacientes" (y "de 300" si hay filtro). */
export function resumenPagina(
  p: Paginacion,
  [singular, plural]: [string, string],
  sinFiltro?: number,
) {
  const nombre = (n: number) => (n === 1 ? singular : plural);
  if (p.total === 0) {
    return sinFiltro ? `Mostrando 0 de ${sinFiltro} ${nombre(sinFiltro)}` : `0 ${plural}`;
  }
  const rango = p.totalPaginas > 1 ? `${p.desde}–${p.hasta}` : `${p.total}`;
  const de =
    p.totalPaginas > 1 || (sinFiltro !== undefined && sinFiltro !== p.total)
      ? ` de ${p.total}`
      : "";
  const filtro =
    sinFiltro !== undefined && sinFiltro !== p.total ? ` (filtrados de ${sinFiltro})` : "";
  return `Mostrando ${rango}${de} ${nombre(p.total)}${filtro}`;
}

/** Pie de tabla con el conteo y los botones de paginación. */
export function TableFooter({
  summary,
  paginacion,
}: {
  summary: string;
  paginacion?: Paginacion;
}) {
  const pagina = paginacion?.pagina ?? 1;
  const totalPaginas = paginacion?.totalPaginas ?? 1;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant/50 px-5 py-3.5">
      <span className="text-body-sm text-on-surface-variant tabular-nums">{summary}</span>
      <div className="flex items-center gap-2">
        {totalPaginas > 1 ? (
          <span className="text-body-sm text-on-surface-variant tabular-nums">
            Página {pagina} de {totalPaginas}
          </span>
        ) : null}
        {(
          [
            ["Anterior", pagina - 1, pagina <= 1],
            ["Siguiente", pagina + 1, pagina >= totalPaginas],
          ] as const
        ).map(([label, destino, deshabilitado]) => (
          <button
            key={label}
            type="button"
            disabled={deshabilitado || !paginacion}
            onClick={() => paginacion?.irA(destino)}
            className="rounded-control border border-outline-variant px-3 py-1.5 text-label-md text-on-surface-variant hover:bg-surface-container-low disabled:pointer-events-none disabled:opacity-50"
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
