import { EliminarCargo } from "@/components/cuentas/acciones-paciente";
import { CARD } from "@/components/ui/estilos";
import {
  dinero,
  formatoCantidad,
  formatoDuracion,
  formatoFechaHora,
  formatoSoloHora,
  minutosEntre,
  type Cuenta,
  type Totales as TotalesCuenta,
} from "@/lib/cuentas-formato";

const CELL = "px-3 py-2.5 first:pl-5 last:pr-5";

/**
 * La cuenta dividida por estancia (zona): cada una con su hora de entrada,
 * sus cargos, subtotal, IVA y total; al final, el total general.
 */
export function TablaCuenta({
  cuenta,
  nombresZona,
  zonasEditables,
  ahora,
}: {
  cuenta: Cuenta;
  nombresZona: Record<string, string>;
  /** Zonas cuyos cargos la cuenta puede quitar; null = ninguna (impresión) */
  zonasEditables: "todas" | string[] | null;
  /** Para calcular cuánto lleva en una estancia abierta */
  ahora: number;
}) {
  const puedeQuitar = (zona: string) =>
    zonasEditables === "todas" || (zonasEditables?.includes(zona) ?? false);

  return (
    <div className="flex flex-col gap-4">
      {cuenta.grupos.map(({ estancia, cargos, totales }) => (
        <section
          key={estancia.id}
          className={`${CARD} overflow-hidden break-inside-avoid print:shadow-none`}
        >
          <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-outline-variant/60 bg-surface-container-low px-5 py-3">
            <h3 className="text-title-md text-on-surface">
              {nombresZona[estancia.zona_slug] ?? estancia.zona_slug}
            </h3>
            <p className="text-body-sm text-on-surface-variant tabular-nums">
              Entró {formatoFechaHora(estancia.entrada)}
              {estancia.salida
                ? ` · salió ${formatoFechaHora(estancia.salida)}`
                : " · sigue en la zona"}
              {" · "}
              {formatoDuracion(minutosEntre(estancia.entrada, estancia.salida, ahora))}
            </p>
          </header>
          {cargos.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead className="border-b border-outline-variant/40">
                  <tr className="text-label-md text-on-surface-variant">
                    <th scope="col" className={CELL}>Hora</th>
                    <th scope="col" className={CELL}>Concepto</th>
                    <th scope="col" className={CELL}>Categoría</th>
                    <th scope="col" className={`${CELL} text-right`}>Cantidad</th>
                    <th scope="col" className={`${CELL} text-right`}>Precio</th>
                    <th scope="col" className={`${CELL} text-right`}>Importe</th>
                    {zonasEditables ? (
                      <th scope="col" className={`${CELL} print:hidden`}>
                        <span className="sr-only">Quitar</span>
                      </th>
                    ) : null}
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/30">
                  {cargos.map((c) => (
                    <tr key={c.id} className="align-top text-body-sm">
                      <td className={`${CELL} whitespace-nowrap text-on-surface-variant tabular-nums`}>
                        {formatoSoloHora(c.momento)}
                      </td>
                      <td className={`${CELL} text-on-surface`}>
                        <span className="font-medium">{c.concepto}</span>
                        {c.detalle || c.notas ? (
                          <span className="block text-on-surface-variant">
                            {[c.detalle, c.notas].filter(Boolean).join(" · ")}
                          </span>
                        ) : null}
                      </td>
                      <td className={`${CELL} whitespace-nowrap text-on-surface-variant`}>
                        {c.categoria}
                        {c.lleva_iva ? (
                          <span className="ml-1.5 rounded-full bg-surface-container px-1.5 text-label-sm">
                            IVA
                          </span>
                        ) : null}
                      </td>
                      <td className={`${CELL} text-right whitespace-nowrap tabular-nums`}>
                        {formatoCantidad(c.cantidad)} {c.unidad}
                      </td>
                      <td className={`${CELL} text-right whitespace-nowrap tabular-nums`}>
                        {dinero.format(c.precio_unitario)}
                      </td>
                      <td className={`${CELL} text-right whitespace-nowrap text-on-surface tabular-nums`}>
                        {dinero.format(c.importe)}
                      </td>
                      {zonasEditables ? (
                        <td className={`${CELL} text-right print:hidden`}>
                          {puedeQuitar(c.zona_slug) ? (
                            <EliminarCargo id={c.id} concepto={c.concepto} />
                          ) : null}
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="px-5 py-4 text-body-sm text-on-surface-variant">
              Sin cargos en esta zona.
            </p>
          )}
          {cargos.length > 0 ? (
            <div className="border-t border-outline-variant/40 px-5 py-3">
              <Totales totales={totales} compacto />
            </div>
          ) : null}
        </section>
      ))}

      {cuenta.grupos.length === 0 ? (
        <p className={`${CARD} p-6 text-body-md text-on-surface-variant`}>
          El paciente todavía no tiene estancias registradas.
        </p>
      ) : null}
    </div>
  );
}

/** Subtotal, IVA y total, alineados a la derecha. */
export function Totales({
  totales,
  compacto = false,
}: {
  totales: TotalesCuenta;
  compacto?: boolean;
}) {
  return (
    <dl
      className={`ml-auto grid w-full max-w-xs grid-cols-[1fr_auto] gap-x-6 gap-y-1 tabular-nums ${
        compacto ? "text-body-sm" : "text-body-md"
      }`}
    >
      <dt className="text-on-surface-variant">Subtotal</dt>
      <dd className="text-right text-on-surface">{dinero.format(totales.subtotal)}</dd>
      <dt className="text-on-surface-variant">
        IVA 16 %{" "}
        <span className="text-body-sm">
          (sobre {dinero.format(totales.gravado)})
        </span>
      </dt>
      <dd className="text-right text-on-surface">{dinero.format(totales.iva)}</dd>
      <dt className={compacto ? "text-label-lg text-on-surface" : "text-title-md text-on-surface"}>
        Total
      </dt>
      <dd
        className={`text-right ${compacto ? "text-label-lg" : "text-title-md"} text-on-surface`}
      >
        {dinero.format(totales.total)}
      </dd>
    </dl>
  );
}
