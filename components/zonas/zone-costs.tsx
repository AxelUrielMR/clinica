"use client";

import { useState, useTransition, type FormEvent } from "react";
import { eliminarTarifa, guardarTarifa } from "@/app/(panel)/zonas/actions";
import { Button } from "@/components/ui/button";
import { BOTON_PELIGRO, CAMPO, CARD } from "@/components/ui/estilos";
import { Campo, ErrorFormulario, Modal, useAviso } from "@/components/ui/modal";
import { QUIROFANO } from "@/lib/acceso";
import {
  UNIDADES_TARIFA,
  UNIDAD_TARIFA,
  dinero,
  type Tarifa,
  type UnidadTarifa,
} from "@/lib/cuentas-formato";

const CELL = "px-5 py-3.5";

/** Tarifas de uso de la zona. Solo Dirección las agrega, edita o quita. */
export function ZoneCosts({
  zonaSlug,
  zoneName,
  tarifas,
  editable,
}: {
  zonaSlug: string;
  zoneName: string;
  tarifas: Tarifa[];
  /** Dirección: puede cambiar precios */
  editable: boolean;
}) {
  // undefined = cerrado; null = nueva
  const [editando, setEditando] = useState<Tarifa | null | undefined>(undefined);
  const [aviso, setAviso] = useAviso();

  return (
    <section aria-labelledby="costos-zona" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="costos-zona" className="text-title-lg text-on-surface">
            Costos de la zona
          </h2>
          <p className="text-body-sm text-on-surface-variant">
            Lo que se carga a la cuenta del paciente por usar esta zona y su equipo.
            {editable ? null : " Solo Dirección cambia los precios."}
          </p>
        </div>
        {editable ? (
          <Button variant="secondary" icon="add" onClick={() => setEditando(null)}>
            Agregar costo
          </Button>
        ) : null}
      </div>

      {tarifas.length > 0 ? (
        <div className={`${CARD} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left whitespace-nowrap">
              <thead className="border-b border-outline-variant/60 bg-surface-container-low">
                <tr>
                  {["Concepto", "Se cobra", "IVA"].map((titulo) => (
                    <th
                      key={titulo}
                      scope="col"
                      className={`${CELL} text-label-md text-on-surface-variant`}
                    >
                      {titulo}
                    </th>
                  ))}
                  <th
                    scope="col"
                    className={`${CELL} text-right text-label-md text-on-surface-variant`}
                  >
                    Costo interno
                  </th>
                  <th
                    scope="col"
                    className={`${CELL} text-right text-label-md text-on-surface-variant`}
                  >
                    Precio
                  </th>
                  {editable ? (
                    <th
                      scope="col"
                      className={`${CELL} text-right text-label-md text-on-surface-variant`}
                    >
                      Acciones
                    </th>
                  ) : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/40">
                {tarifas.map((tarifa) => (
                  <tr key={tarifa.id} className="transition-colors hover:bg-surface-container-low/60">
                    <td className={`${CELL} text-body-md font-medium text-on-surface`}>
                      {tarifa.nombre}
                      {tarifa.es_estancia ? (
                        <span className="block text-body-sm font-normal text-on-surface-variant">
                          Se carga al dar de alta
                        </span>
                      ) : null}
                    </td>
                    <td className={`${CELL} text-body-md text-on-surface-variant`}>
                      {UNIDAD_TARIFA.get(tarifa.unidad)?.label}
                    </td>
                    <td className={`${CELL} text-body-md text-on-surface-variant`}>
                      {tarifa.lleva_iva ? "16 %" : "Sin IVA"}
                    </td>
                    <td className={`${CELL} text-right text-body-md text-on-surface-variant tabular-nums`}>
                      {tarifa.costo === null ? "—" : dinero.format(tarifa.costo)}
                    </td>
                    <td className={`${CELL} text-right text-body-md text-on-surface tabular-nums`}>
                      {tarifa.usa_tabulador ? (
                        <span className="text-on-surface-variant">Según tabulador</span>
                      ) : (
                        <>
                          {dinero.format(tarifa.precio)}{" "}
                          <span className="text-body-sm text-on-surface-variant">
                            {UNIDAD_TARIFA.get(tarifa.unidad)?.suffix}
                          </span>
                        </>
                      )}
                    </td>
                    {editable ? (
                      <td className={`${CELL} text-right`}>
                        <button
                          type="button"
                          onClick={() => setEditando(tarifa)}
                          aria-label={`Editar ${tarifa.nombre}`}
                          className="text-label-md text-primary hover:underline"
                        >
                          Editar
                        </button>
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <p className={`${CARD} p-6 text-body-md text-on-surface-variant`}>
          Esta zona todavía no tiene costos.
          {editable ? " Usa “Agregar costo” para registrar el primero." : null}
        </p>
      )}

      {editando !== undefined ? (
        <TarifaDialog
          key={editando?.id ?? "nueva"}
          zonaSlug={zonaSlug}
          zoneName={zoneName}
          tarifa={editando}
          onClose={() => setEditando(undefined)}
          onDone={(mensaje) => {
            setEditando(undefined);
            setAviso(mensaje);
          }}
        />
      ) : null}

      {aviso}
    </section>
  );
}

function TarifaDialog({
  zonaSlug,
  zoneName,
  tarifa,
  onClose,
  onDone,
}: {
  zonaSlug: string;
  zoneName: string;
  tarifa: Tarifa | null;
  onClose: () => void;
  onDone: (mensaje: string) => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  const [enviando, startTransition] = useTransition();
  const [unidad, setUnidad] = useState<UnidadTarifa>(tarifa?.unidad ?? "hora");
  const [tabulador, setTabulador] = useState(tarifa?.usa_tabulador ?? false);

  const guardar = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const datos = new FormData(event.currentTarget);
    startTransition(async () => {
      const r = await guardarTarifa({ error: null }, datos);
      if (r.error) setError(r.error);
      else onDone(r.mensaje ?? "Costo guardado");
    });
  };

  const eliminar = () => {
    if (!tarifa) return;
    const datos = new FormData();
    datos.set("id", String(tarifa.id));
    startTransition(async () => {
      const r = await eliminarTarifa({ error: null }, datos);
      if (r.error) setError(r.error);
      else onDone(r.mensaje ?? "Costo eliminado");
    });
  };

  return (
    <Modal
      titulo={tarifa ? "Editar costo" : `Agregar costo a ${zoneName}`}
      descripcion="Los cargos ya registrados conservan el precio con que se hicieron."
      onClose={onClose}
    >
      <form onSubmit={guardar} className="flex flex-col gap-4">
        <input type="hidden" name="zona" value={zonaSlug} />
        {tarifa ? <input type="hidden" name="id" value={tarifa.id} /> : null}
        <Campo etiqueta="Concepto">
          <input
            name="nombre"
            required
            autoComplete="off"
            defaultValue={tarifa?.nombre}
            placeholder="Ej. Uso de máquina de anestesia"
            className={CAMPO}
          />
        </Campo>
        <div className="grid grid-cols-2 gap-4">
          <Campo etiqueta="Se cobra">
            <select
              name="unidad"
              required
              value={unidad}
              onChange={(e) => setUnidad(e.target.value as UnidadTarifa)}
              className={CAMPO}
            >
              {UNIDADES_TARIFA.filter((u) => u.value !== "ml" || zonaSlug === QUIROFANO).map((u) => (
                <option key={u.value} value={u.value}>
                  {u.label}
                </option>
              ))}
            </select>
          </Campo>
          {tabulador ? (
            <Campo etiqueta="Precio" ayuda="Se captura en Tabuladores, abajo de los costos.">
              <input readOnly disabled value="Según tabulador" className={CAMPO} />
              <input type="hidden" name="precio" value={tarifa?.precio ?? 0} />
            </Campo>
          ) : (
            <Campo etiqueta="Precio (MXN, sin IVA)">
              <input
                name="precio"
                type="number"
                required
                min={0}
                step="0.01"
                defaultValue={tarifa?.precio}
                placeholder="0.00"
                className={`${CAMPO} tabular-nums`}
              />
            </Campo>
          )}
          <Campo etiqueta="Costo interno" opcional ayuda="Lo que le cuesta a la clínica.">
            <input
              name="costo"
              type="number"
              min={0}
              step="0.01"
              defaultValue={tarifa?.costo ?? ""}
              placeholder="0.00"
              className={`${CAMPO} tabular-nums`}
            />
          </Campo>
          <label className="mt-6 flex items-center gap-2 text-label-md text-on-surface">
            <input
              type="checkbox"
              name="lleva_iva"
              defaultChecked={tarifa?.lleva_iva ?? false}
              className="h-4 w-4 accent-primary"
            />
            Lleva IVA (16 %)
          </label>
          <label className="col-span-2 flex items-center gap-2 text-label-md text-on-surface">
            <input
              type="checkbox"
              name="usa_tabulador"
              checked={tabulador}
              onChange={(e) => setTabulador(e.target.checked)}
              className="h-4 w-4 accent-primary"
            />
            Se cobra con tabulador (un precio por cada cantidad)
          </label>
          {unidad === "hora" ? (
            <label className="col-span-2 flex items-center gap-2 text-label-md text-on-surface">
              <input
                type="checkbox"
                name="es_estancia"
                defaultChecked={tarifa?.es_estancia ?? false}
                className="h-4 w-4 accent-primary"
              />
              Es la estancia: se cobra al dar de alta, por el tiempo en la zona
            </label>
          ) : null}
        </div>

        <ErrorFormulario>{error}</ErrorFormulario>

        {confirmando ? (
          <div className="flex flex-col gap-3 rounded-md bg-error-container/40 p-3.5">
            <p className="text-body-sm text-on-surface">
              ¿Eliminar <strong>{tarifa?.nombre}</strong>? Los cargos ya hechos no cambian.
            </p>
            <div className="flex justify-end gap-2.5">
              <Button variant="secondary" onClick={() => setConfirmando(false)} disabled={enviando}>
                Cancelar
              </Button>
              <Button icon="delete" onClick={eliminar} disabled={enviando} className={BOTON_PELIGRO}>
                {enviando ? "Eliminando…" : "Eliminar"}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            {tarifa ? (
              <Button variant="secondary" icon="delete" onClick={() => setConfirmando(true)}>
                Eliminar
              </Button>
            ) : (
              <span />
            )}
            <Button type="submit" icon="save" disabled={enviando} className="disabled:opacity-60">
              {enviando ? "Guardando…" : tarifa ? "Guardar cambios" : "Agregar costo"}
            </Button>
          </div>
        )}
      </form>
    </Modal>
  );
}
