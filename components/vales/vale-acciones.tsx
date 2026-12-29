"use client";

import { startTransition, useActionState, useState } from "react";
import {
  confirmarRecibido,
  resolverVale,
  type EstadoAccion,
} from "@/app/(panel)/inventario/pedidos/actions";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal";
import type { MovimientoPedido } from "@/lib/vales";
import { CAMPO } from "./vale-form";

const INICIAL: EstadoAccion = { error: null };

/** Dirección: autorizar o rechazar un vale pendiente. */
export function ResolverVale({ id }: { id: number }) {
  const [estado, accion, enviando] = useActionState(resolverVale, INICIAL);
  const [rechazando, setRechazando] = useState(false);

  return (
    <form action={accion} className="flex flex-col gap-3">
      <input type="hidden" name="id" value={id} />
      {/* En un campo oculto: el name/value del botón no siempre llega al servidor */}
      <input type="hidden" name="decision" value={rechazando ? "rechazado" : "autorizado"} />
      {rechazando ? (
        <>
          <label className="flex flex-col gap-1.5 text-label-md text-on-surface">
            Motivo del rechazo (opcional)
            <textarea name="motivo" rows={3} autoFocus className={`${CAMPO} resize-y`} />
          </label>
          <div className="flex flex-wrap justify-end gap-3">
            <Button variant="secondary" onClick={() => setRechazando(false)} disabled={enviando}>
              Cancelar
            </Button>
            <Button
              type="submit"
              icon="cancel"
              disabled={enviando}
              className="bg-error! hover:opacity-90 disabled:opacity-60"
            >
              {enviando ? "Rechazando…" : "Confirmar rechazo"}
            </Button>
          </div>
        </>
      ) : (
        <div className="flex flex-wrap justify-end gap-3">
          <Button
            variant="secondary"
            icon="cancel"
            onClick={() => setRechazando(true)}
            disabled={enviando}
          >
            Rechazar
          </Button>
          <Button
            type="submit"
            icon="check_circle"
            disabled={enviando}
            className="disabled:opacity-60"
          >
            {enviando ? "Autorizando…" : "Autorizar"}
          </Button>
        </div>
      )}
      <MensajeError mensaje={estado.error} />
    </form>
  );
}

/**
 * Zona: confirmar que el material de un pedido autorizado llegó. Abre un
 * diálogo con lo que sale del almacén general y lo que entra a la zona.
 */
export function ConfirmarRecibido({
  id,
  supervisorGuardia,
  movimientos,
  nombreZona,
  paciente,
  cargados,
}: {
  id: number;
  supervisorGuardia: string;
  movimientos: MovimientoPedido[];
  nombreZona: string;
  /** Nombre del paciente del pedido; null = es para la zona */
  paciente: string | null;
  /** `orden` de los renglones que ya se cargaron al paciente */
  cargados: number[];
}) {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <div className="flex flex-col gap-3">
        <p className="text-body-sm text-on-surface-variant">
          {paciente !== null
            ? "Lo pedido ya se cargó a la cuenta del paciente. Al confirmar, solo se ajusta si llegó otra cantidad."
            : `Al confirmar, lo recibido sale del almacén general y entra al inventario de ${nombreZona}.`}
        </p>
        <div className="flex justify-end">
          <Button icon="verified" onClick={() => setAbierto(true)}>
            Confirmar recibido
          </Button>
        </div>
      </div>
      {abierto ? (
        <ConfirmarDialog
          id={id}
          supervisorGuardia={supervisorGuardia}
          movimientos={movimientos}
          nombreZona={nombreZona}
          paciente={paciente}
          cargados={cargados}
          onClose={() => setAbierto(false)}
        />
      ) : null}
    </>
  );
}

const CELDA = "px-3 py-2.5 first:pl-0 last:pr-0";

function ConfirmarDialog({
  id,
  supervisorGuardia,
  movimientos,
  nombreZona,
  paciente,
  cargados,
  onClose,
}: {
  id: number;
  supervisorGuardia: string;
  movimientos: MovimientoPedido[];
  nombreZona: string;
  paciente: string | null;
  cargados: number[];
  onClose: () => void;
}) {
  const [estado, accion, enviando] = useActionState(confirmarRecibido, INICIAL);
  const [cantidades, setCantidades] = useState<Record<number, string>>(() =>
    Object.fromEntries(movimientos.map((m) => [m.orden, String(m.surtido ?? m.pedido)])),
  );

  const paraPaciente = paciente !== null;
  // Con paciente, la existencia la revisa el servidor: parte ya se descontó
  const faltantes = paraPaciente
    ? []
    : movimientos.filter((m) => {
        const n = Number(cantidades[m.orden]);
        return m.producto_id !== null && m.origen_existencia !== null && n > m.origen_existencia;
      });

  return (
    <Modal
      titulo="Confirmar lo que llegó"
      descripcion={
        paraPaciente
          ? "Revisa cuánto llegó de cada renglón. La cuenta del paciente queda con esa cantidad."
          : "Revisa cuánto llegó de cada renglón. Así se moverán las existencias."
      }
      ancho="max-w-4xl"
      onClose={onClose}
    >
      <form
        // Sin `action`: así React no vacía el formulario si hay error
        onSubmit={(event) => {
          event.preventDefault();
          const datos = new FormData(event.currentTarget);
          startTransition(() => accion(datos));
        }}
        className="flex flex-col gap-4"
      >
        <input type="hidden" name="id" value={id} />
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead className="border-b border-outline-variant/60">
              <tr className="text-label-md text-on-surface-variant">
                <th scope="col" className={CELDA}>Producto</th>
                <th scope="col" className={`${CELDA} w-28`}>Llegó</th>
                {paraPaciente ? (
                  <th scope="col" colSpan={2} className={CELDA}>
                    Cuenta de {paciente || "paciente"}
                  </th>
                ) : (
                  <>
                    <th scope="col" className={CELDA}>Sale de: Almacén general</th>
                    <th scope="col" className={CELDA}>Entra a: {nombreZona}</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/40">
              {movimientos.map((m) => {
                const texto = cantidades[m.orden] ?? "";
                const n = /^\d+$/.test(texto) ? Number(texto) : 0;
                const falta =
                  !paraPaciente && m.producto_id !== null && m.origen_existencia !== null && n > m.origen_existencia;
                return (
                  <tr key={m.orden} className="align-top text-body-sm">
                    <td className={`${CELDA} text-on-surface`}>
                      <span className="block text-body-md font-medium">{m.nombre}</span>
                      <span className="text-on-surface-variant tabular-nums">
                        Pedido: {m.pedido}
                        {m.surtido !== null ? ` · surtido: ${m.surtido}` : ""}
                      </span>
                    </td>
                    <td className={CELDA}>
                      <input
                        name={`recibido_${m.orden}`}
                        type="number"
                        inputMode="numeric"
                        min={0}
                        step={1}
                        required
                        aria-label={`Cantidad que llegó de ${m.nombre}`}
                        value={texto}
                        onChange={(e) =>
                          setCantidades((c) => ({ ...c, [m.orden]: e.target.value }))
                        }
                        className={`${CAMPO} tabular-nums ${falta ? "border-error!" : ""}`}
                      />
                    </td>
                    {paraPaciente ? (
                      <td colSpan={2} className={`${CELDA} text-on-surface-variant`}>
                        {cargados.includes(m.orden)
                          ? "Ya cargado. Si cambias la cantidad, se ajustan la cuenta y el almacén general."
                          : m.producto_id === null
                            ? "No está en el inventario: no se carga solo."
                            : "Falta cargarlo: se carga al confirmar, si tiene precio y hay existencia."}
                      </td>
                    ) : m.producto_id === null ? (
                      <td colSpan={2} className={`${CELDA} text-on-surface-variant`}>
                        No está en el inventario: no se mueve ninguna existencia.
                      </td>
                    ) : (
                      <>
                        <td className={`${CELDA} tabular-nums`}>
                          {m.origen_id === null ? (
                            <span className="text-on-surface-variant">
                              No está en el almacén general: no se descuenta.
                            </span>
                          ) : (
                            <>
                              <Cambio
                                antes={m.origen_existencia ?? 0}
                                despues={(m.origen_existencia ?? 0) - n}
                                unidad={m.unidad}
                                signo="−"
                                cantidad={n}
                              />
                              {falta ? (
                                <span className="block text-error">
                                  Solo hay {m.origen_existencia} {m.unidad}.
                                </span>
                              ) : null}
                            </>
                          )}
                        </td>
                        <td className={`${CELDA} tabular-nums`}>
                          <Cambio
                            antes={m.destino_existencia ?? 0}
                            despues={(m.destino_existencia ?? 0) + n}
                            unidad={m.unidad}
                            signo="+"
                            cantidad={n}
                          />
                          {m.destino_id === null && n > 0 ? (
                            <span className="block text-on-surface-variant">
                              Se agrega al inventario de la zona.
                            </span>
                          ) : null}
                        </td>
                      </>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <label className="flex flex-col gap-1.5 text-label-md text-on-surface">
          Supervisor de guardia que recibe
          <input
            name="supervisor_guardia"
            required
            autoComplete="off"
            defaultValue={supervisorGuardia}
            className={CAMPO}
          />
        </label>

        <MensajeError mensaje={estado.error} />

        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={onClose} disabled={enviando}>
            Cancelar
          </Button>
          <Button
            type="submit"
            icon="verified"
            disabled={enviando || faltantes.length > 0}
            className="disabled:opacity-60"
          >
            {enviando ? "Confirmando…" : paraPaciente ? "Confirmar recibido" : "Confirmar y mover existencias"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/** "5 → 3 pzas (−2)". */
function Cambio({
  antes,
  despues,
  unidad,
  signo,
  cantidad,
}: {
  antes: number;
  despues: number;
  unidad: string;
  signo: "+" | "−";
  cantidad: number;
}) {
  return (
    <span className="text-body-md text-on-surface">
      {antes} → <strong>{despues}</strong> {unidad}{" "}
      <span className={signo === "−" ? "text-error" : "text-success"}>
        ({signo}
        {cantidad})
      </span>
    </span>
  );
}

function MensajeError({ mensaje }: { mensaje: string | null }) {
  if (!mensaje) return null;
  return (
    <p
      role="alert"
      className="flex items-start gap-2 rounded-control bg-error-container px-3 py-2 text-body-md text-on-error-container"
    >
      <Icon name="warning" className="mt-0.5 text-[18px]" />
      {mensaje}
    </p>
  );
}
