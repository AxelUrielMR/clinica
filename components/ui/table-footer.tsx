/**
 * Pie de tabla con el conteo y los botones de paginación.
 * Todavía no hay paginación real: los botones quedan deshabilitados
 * porque todos los registros caben en una página.
 */
export function TableFooter({ summary }: { summary: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-t border-outline-variant/50 px-5 py-3.5">
      <span className="text-body-sm text-on-surface-variant tabular-nums">
        {summary}
      </span>
      <div className="flex items-center gap-2">
        {["Anterior", "Siguiente"].map((label) => (
          <button
            key={label}
            type="button"
            disabled
            className="rounded-control border border-outline-variant px-3 py-1.5 text-label-md text-on-surface-variant hover:bg-surface-container-low disabled:pointer-events-none disabled:opacity-50"
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
