"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CARD } from "@/components/ui/estilos";
import { StatusBadge } from "@/components/ui/status-badge";
import { TableFooter } from "@/components/ui/table-footer";
import {
  ESTADO_CIRUGIA,
  formatoDuracion,
  minutosEntre,
  type Cirugia,
} from "@/lib/cuentas-formato";
import { coincide } from "@/lib/texto";
import { formatoFecha, formatoHora } from "@/lib/vales-formato";

const CELL = "px-3 py-3.5 first:pl-5 last:pr-5";

/** Texto en que busca la lupa del topbar: paciente, procedimiento, equipo, sala. */
function textoBuscable(c: Cirugia) {
  return [
    c.paciente?.nombre,
    c.paciente?.expediente,
    c.procedimiento,
    c.sala,
    ESTADO_CIRUGIA[c.estado].label,
    ...c.personal.map((p) => p.nombre),
  ]
    .filter(Boolean)
    .join(" ");
}

/** Tabla de cirugías, filtrada por lo que se escribe en el buscador (?q=). */
export function TablaCirugias({ cirugias, ahora }: { cirugias: Cirugia[]; ahora: number }) {
  const busqueda = useSearchParams().get("q") ?? "";
  const visibles = cirugias.filter((c) => coincide(textoBuscable(c), busqueda));

  return (
    <div className={`${CARD} overflow-hidden`}>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead className="border-b border-outline-variant/60 bg-surface-container-low">
            <tr>
              {["Fecha", "Paciente", "Procedimiento", "Cirujano", "Tiempo quirúrgico", "Estado"].map(
                (titulo) => (
                  <th
                    key={titulo}
                    scope="col"
                    className={`${CELL} text-label-md whitespace-nowrap text-on-surface-variant`}
                  >
                    {titulo}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant/40">
            {visibles.map((c) => {
              const estado = ESTADO_CIRUGIA[c.estado];
              const cirujano =
                c.personal.find((p) => p.rol.toLowerCase().startsWith("cirujano")) ?? c.personal[0];
              return (
                <tr key={c.id} className="transition-colors hover:bg-surface-container-low/60">
                  <td className={`${CELL} text-body-sm whitespace-nowrap text-on-surface-variant tabular-nums`}>
                    {formatoFecha(c.fecha)}
                    {c.hora ? ` · ${formatoHora(c.hora)}` : ""}
                  </td>
                  <td className={`${CELL} text-body-md text-on-surface`}>
                    {c.paciente?.nombre ?? "—"}
                  </td>
                  <td className={`${CELL} text-body-md`}>
                    <Link href={`/cirugias/${c.id}`} className="font-medium text-primary hover:underline">
                      {c.procedimiento}
                    </Link>
                  </td>
                  <td className={`${CELL} text-body-md text-on-surface-variant`}>
                    {cirujano?.nombre ?? "—"}
                  </td>
                  <td className={`${CELL} text-body-sm whitespace-nowrap text-on-surface-variant tabular-nums`}>
                    {c.inicio ? formatoDuracion(minutosEntre(c.inicio, c.fin, ahora)) : "—"}
                  </td>
                  <td className={`${CELL} whitespace-nowrap`}>
                    <StatusBadge compact tone={estado.tone}>
                      {estado.label}
                    </StatusBadge>
                  </td>
                </tr>
              );
            })}
            {visibles.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-10 text-center text-body-md text-on-surface-variant">
                  {cirugias.length === 0
                    ? "Todavía no hay cirugías registradas."
                    : "Ninguna cirugía coincide con la búsqueda."}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
      <TableFooter
        summary={
          visibles.length === cirugias.length
            ? `Mostrando ${cirugias.length} ${cirugias.length === 1 ? "cirugía" : "cirugías"}`
            : `Mostrando ${visibles.length} de ${cirugias.length} cirugías`
        }
      />
    </div>
  );
}
