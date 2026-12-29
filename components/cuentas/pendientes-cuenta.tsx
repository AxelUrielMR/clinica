import { AvisoSinCargar, CobrarEstancias } from "@/components/cuentas/acciones-paciente";
import { CARD } from "@/components/ui/estilos";
import {
  dinero,
  formatoCantidad,
  type EstanciaPorCobrar,
  type InsumoSinCargar,
} from "@/lib/cuentas-formato";

/**
 * Lo que todavía no está en la cuenta: la estancia (se cobra al dar de alta)
 * y lo pedido para el paciente. No se imprime.
 */
export function PendientesCuenta({
  pacienteId,
  conAlta,
  esDireccion,
  estancias,
  sinCargar,
  nombresZona,
}: {
  pacienteId: number;
  conAlta: boolean;
  esDireccion: boolean;
  estancias: EstanciaPorCobrar[];
  sinCargar: InsumoSinCargar[];
  nombresZona: Record<string, string>;
}) {
  const faltan = estancias.filter((e) => !e.ya_cargada);
  if (faltan.length === 0 && sinCargar.length === 0) return null;

  return (
    <div className={`${CARD} flex flex-col gap-4 p-5 print:hidden`}>
      {faltan.length > 0 ? (
        <div className="flex flex-col gap-3">
          <div>
            <h3 className="text-title-md text-on-surface">
              {conAlta ? "Falta cobrar la estancia" : "Estancia hasta ahora"}
            </h3>
            <p className="text-body-sm text-on-surface-variant">
              {conAlta
                ? `El total no la incluye.${esDireccion ? "" : " Dirección puede cargarla."}`
                : "Todavía no está en el total: se carga al dar de alta."}
            </p>
          </div>
          <ul className="flex flex-col gap-1 text-body-sm tabular-nums">
            {faltan.map((e) => (
              <li
                key={`${e.estancia_id}-${e.tarifa_id}`}
                className="flex items-baseline justify-between gap-3"
              >
                <span className="text-on-surface">
                  {e.concepto}{" "}
                  <span className="text-on-surface-variant">
                    · {nombresZona[e.zona_slug] ?? e.zona_slug} · {formatoCantidad(e.horas)} h
                  </span>
                </span>
                <span className="shrink-0 text-on-surface">
                  {e.importe === null ? "Sin precio" : dinero.format(e.importe)}
                </span>
              </li>
            ))}
          </ul>
          {conAlta && esDireccion && faltan.some((e) => e.importe !== null) ? (
            <CobrarEstancias pacienteId={pacienteId} />
          ) : null}
        </div>
      ) : null}
      <AvisoSinCargar insumos={sinCargar} />
    </div>
  );
}
