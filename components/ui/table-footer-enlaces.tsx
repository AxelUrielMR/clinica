import Link from "next/link";

/**
 * Pie de tabla para listas que se paginan en el servidor (`?pagina=`).
 * `href` arma la URL de cada página.
 */
export function TableFooterEnlaces({
  summary,
  pagina,
  totalPaginas,
  href,
}: {
  summary: string;
  pagina: number;
  totalPaginas: number;
  href: (pagina: number) => string;
}) {
  const BOTON =
    "rounded-control border border-outline-variant px-3 py-1.5 text-label-md text-on-surface-variant";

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
        ).map(([label, destino, deshabilitado]) =>
          deshabilitado ? (
            <span key={label} aria-disabled="true" className={`${BOTON} opacity-50`}>
              {label}
            </span>
          ) : (
            <Link key={label} href={href(destino)} className={`${BOTON} hover:bg-surface-container-low`}>
              {label}
            </Link>
          ),
        )}
      </div>
    </div>
  );
}
