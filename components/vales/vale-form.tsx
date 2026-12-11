"use client";

import { useActionState, useId, useState, startTransition } from "react";
import { crearVale, type EstadoAccion } from "@/app/(panel)/vales/actions";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

export const CAMPO =
  "w-full rounded-control border border-outline-variant bg-surface-container-lowest px-3 py-2 text-body-md text-on-surface outline-none placeholder:text-outline focus:border-primary disabled:bg-surface-container-low disabled:text-on-surface-variant";

const CARD =
  "rounded-lg border border-outline-variant/60 bg-surface-container-lowest shadow-sm";

type Renglon = { id: number; nombre: string; cantidad: string; surtido: string };

const INICIAL: EstadoAccion = { error: null };

export function ValeForm({
  zonas,
  zonaInicial,
  zonaFija,
  fecha,
  hora,
  insumos,
}: {
  zonas: { slug: string; nombre: string }[];
  zonaInicial: string;
  /** La cuenta es de una zona: no puede pedir para otra. */
  zonaFija: boolean;
  fecha: string;
  hora: string;
  /** Nombres del inventario, para sugerir al escribir. */
  insumos: string[];
}) {
  const [estado, accion, enviando] = useActionState(crearVale, INICIAL);
  const [renglones, setRenglones] = useState<Renglon[]>([]);
  const [siguienteId, setSiguienteId] = useState(1);
  const listaInsumos = useId();

  function agregar() {
    setRenglones((actuales) => [
      ...actuales,
      { id: siguienteId, nombre: "", cantidad: "1", surtido: "" },
    ]);
    setSiguienteId((id) => id + 1);
  }

  function cambiar(id: number, campo: keyof Omit<Renglon, "id">, valor: string) {
    setRenglones((actuales) =>
      actuales.map((r) => (r.id === id ? { ...r, [campo]: valor } : r)),
    );
  }

  function quitar(id: number) {
    setRenglones((actuales) => actuales.filter((r) => r.id !== id));
  }

  return (
    <form
      // Sin `action`: así React no vacía el formulario si el servidor
      // devuelve un error.
      onSubmit={(event) => {
        event.preventDefault();
        const datos = new FormData(event.currentTarget);
        startTransition(() => accion(datos));
      }}
      className="flex flex-col gap-6"
    >
      <section className={`${CARD} flex flex-col gap-5 p-6`}>
        <h2 className="text-title-lg text-on-surface">Datos del vale</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Campo etiqueta="Fecha">
            <input name="fecha" type="date" required defaultValue={fecha} className={CAMPO} />
          </Campo>
          <Campo etiqueta="Hora">
            <input name="hora" type="time" required defaultValue={hora} className={CAMPO} />
          </Campo>
          <Campo etiqueta="Área a surtir">
            {zonaFija ? <input type="hidden" name="zona" value={zonaInicial} /> : null}
            <select
              name={zonaFija ? undefined : "zona"}
              required
              disabled={zonaFija}
              defaultValue={zonaInicial}
              className={CAMPO}
            >
              <option value="" disabled>
                Elige una zona
              </option>
              {zonas.map((zona) => (
                <option key={zona.slug} value={zona.slug}>
                  {zona.nombre}
                </option>
              ))}
            </select>
          </Campo>
          <Campo etiqueta="Nombre de quien solicita">
            <input name="solicitante" required autoComplete="off" className={CAMPO} />
          </Campo>
          <Campo etiqueta="Número de cama" opcional>
            <input name="cama" autoComplete="off" className={CAMPO} />
          </Campo>
          <Campo etiqueta="Nombre del paciente" opcional>
            <input name="paciente" autoComplete="off" className={CAMPO} />
          </Campo>
        </div>
      </section>

      <section className={`${CARD} flex flex-col gap-4 p-6`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-title-lg text-on-surface">Medicamentos y material</h2>
            <p className="text-body-sm text-on-surface-variant">
              {renglones.length === 0
                ? "Agrega cada medicamento o material que se pide."
                : `${renglones.length} ${renglones.length === 1 ? "renglón" : "renglones"}`}
            </p>
          </div>
          <Button variant="secondary" icon="add" onClick={agregar}>
            Agregar medicamento/material
          </Button>
        </div>

        <datalist id={listaInsumos}>
          {insumos.map((nombre) => (
            <option key={nombre} value={nombre} />
          ))}
        </datalist>

        {renglones.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead className="border-b border-outline-variant/60">
                <tr>
                  <th scope="col" className="py-2 pr-3 text-label-md text-on-surface-variant">
                    Medicamento / material
                  </th>
                  <th scope="col" className="w-28 px-3 py-2 text-label-md text-on-surface-variant">
                    Cantidad
                  </th>
                  <th scope="col" className="w-28 px-3 py-2 text-label-md text-on-surface-variant">
                    Surtido
                  </th>
                  <th scope="col" className="w-12 py-2 pl-3">
                    <span className="sr-only">Quitar</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/40">
                {renglones.map((r, indice) => (
                  <tr key={r.id}>
                    <td className="min-w-56 py-2 pr-3">
                      <input
                        name="item_nombre"
                        required
                        list={listaInsumos}
                        autoComplete="off"
                        // El renglón recién agregado recibe el foco
                        autoFocus={indice === renglones.length - 1 && r.nombre === ""}
                        aria-label={`Medicamento o material, renglón ${indice + 1}`}
                        placeholder="Nombre"
                        value={r.nombre}
                        onChange={(e) => cambiar(r.id, "nombre", e.target.value)}
                        className={CAMPO}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        name="item_cantidad"
                        type="number"
                        inputMode="numeric"
                        min={1}
                        step={1}
                        required
                        aria-label={`Cantidad, renglón ${indice + 1}`}
                        value={r.cantidad}
                        onChange={(e) => cambiar(r.id, "cantidad", e.target.value)}
                        className={`${CAMPO} tabular-nums`}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        name="item_surtido"
                        type="number"
                        inputMode="numeric"
                        min={0}
                        step={1}
                        aria-label={`Surtido, renglón ${indice + 1}`}
                        placeholder="—"
                        value={r.surtido}
                        onChange={(e) => cambiar(r.id, "surtido", e.target.value)}
                        className={`${CAMPO} tabular-nums`}
                      />
                    </td>
                    <td className="py-2 pl-3 text-right">
                      <button
                        type="button"
                        onClick={() => quitar(r.id)}
                        aria-label={`Quitar renglón ${indice + 1}`}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-control text-on-surface-variant transition-colors hover:bg-error-container hover:text-on-error-container"
                      >
                        <Icon name="delete" className="text-[20px]" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>

      <section className={`${CARD} flex flex-col gap-5 p-6`}>
        <h2 className="text-title-lg text-on-surface">Entrega y responsables</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Campo etiqueta="Nombre de quien surte" opcional>
            <input name="quien_surte" autoComplete="off" className={CAMPO} />
          </Campo>
          <Campo etiqueta="Supervisor de guardia" opcional>
            <input name="supervisor_guardia" autoComplete="off" className={CAMPO} />
          </Campo>
          <Campo etiqueta="Supervisor de farmacia" opcional>
            <input name="supervisor_farmacia" autoComplete="off" className={CAMPO} />
          </Campo>
          <div className="sm:col-span-2 lg:col-span-3">
            <Campo etiqueta="Observaciones" opcional>
              <textarea name="observaciones" rows={3} className={`${CAMPO} resize-y`} />
            </Campo>
          </div>
        </div>
        <p className="text-body-sm text-on-surface-variant">
          La confirmación de que el material se recibió se hace desde el vale,
          una vez que Dirección lo autorice.
        </p>
      </section>

      {estado.error ? (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-control bg-error-container px-3 py-2 text-body-md text-on-error-container"
        >
          <Icon name="warning" className="mt-0.5 text-[18px]" />
          {estado.error}
        </p>
      ) : null}

      <div className="flex justify-end">
        <Button
          type="submit"
          icon="send"
          disabled={enviando || renglones.length === 0}
          className="disabled:opacity-60"
        >
          {enviando ? "Enviando…" : "Enviar a Dirección"}
        </Button>
      </div>
    </form>
  );
}

function Campo({
  etiqueta,
  opcional = false,
  children,
}: {
  etiqueta: string;
  opcional?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1.5 text-label-md text-on-surface">
      <span>
        {etiqueta}
        {opcional ? <span className="text-on-surface-variant"> (opcional)</span> : null}
      </span>
      {children}
    </label>
  );
}
