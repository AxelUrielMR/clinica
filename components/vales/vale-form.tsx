"use client";

import { useActionState, useState, startTransition } from "react";
import { crearVale, type EstadoAccion } from "@/app/(panel)/inventario/pedidos/actions";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { BuscadorProducto } from "@/components/inventario/buscador-producto";
import type { InsumoCargo } from "@/lib/cuentas-formato";

export const CAMPO =
  "w-full rounded-control border border-outline-variant bg-surface-container-lowest px-3 py-2 text-body-md text-on-surface outline-none placeholder:text-outline focus:border-primary disabled:bg-surface-container-low disabled:text-on-surface-variant";

const CARD =
  "rounded-lg border border-outline-variant/60 bg-surface-container-lowest shadow-sm";

type Renglon = {
  id: number;
  nombre: string;
  /** Producto del inventario elegido en el buscador */
  productoId: number | null;
  cantidad: string;
  surtido: string;
};

const INICIAL: EstadoAccion = { error: null };

export function ValeForm({
  zonas,
  zonaInicial,
  zonaFija,
  fecha,
  hora,
  insumos,
  pacientes,
}: {
  zonas: { slug: string; nombre: string }[];
  zonaInicial: string;
  /** La cuenta es de una zona: no puede pedir para otra. */
  zonaFija: boolean;
  fecha: string;
  hora: string;
  /** Productos del almacén general: lo único que se puede pedir */
  insumos: InsumoCargo[];
  /** Pacientes de la zona, para ligar el pedido a uno */
  pacientes: { id: number; nombre: string; zona_slug: string }[];
}) {
  const [estado, accion, enviando] = useActionState(crearVale, INICIAL);
  const [renglones, setRenglones] = useState<Renglon[]>([]);
  const [siguienteId, setSiguienteId] = useState(1);
  const [zona, setZona] = useState(zonaInicial);
  const [pacienteId, setPacienteId] = useState("");
  const porId = new Map(insumos.map((p) => [p.id, p]));
  const pacientesZona = pacientes.filter((p) => p.zona_slug === zona);

  function agregar() {
    setRenglones((actuales) => [
      ...actuales,
      { id: siguienteId, nombre: "", productoId: null, cantidad: "1", surtido: "" },
    ]);
    setSiguienteId((id) => id + 1);
  }

  function cambiar<K extends keyof Omit<Renglon, "id">>(id: number, campo: K, valor: Renglon[K]) {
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
        <h2 className="text-title-lg text-on-surface">Datos del pedido</h2>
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
              value={zona}
              onChange={(e) => {
                setZona(e.target.value);
                setPacienteId("");
              }}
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
          <Campo etiqueta="Paciente" opcional>
            <select
              name="paciente_id"
              value={pacienteId}
              onChange={(e) => setPacienteId(e.target.value)}
              className={CAMPO}
            >
              <option value="">Sin paciente (para la zona)</option>
              {pacientesZona.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre}
                </option>
              ))}
            </select>
          </Campo>
        </div>
        <p className="text-body-sm text-on-surface-variant">
          {pacienteId
            ? "Al enviar el pedido se carga a la cuenta del paciente y se descuenta del almacén general. No hay que registrar el cargo aparte."
            : "Sin paciente, lo recibido entra al stock de la zona y no se carga a ninguna cuenta."}
        </p>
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
                {renglones.map((r, indice) => {
                  const producto = r.productoId === null ? undefined : porId.get(r.productoId);
                  return (
                  <tr key={r.id}>
                    <td className="min-w-56 py-2 pr-3">
                      <input type="hidden" name="item_producto" value={producto?.id ?? ""} />
                      <BuscadorProducto
                        productos={insumos}
                        name="item_nombre"
                        required
                        libre
                        // El renglón recién agregado recibe el foco
                        autoFocus={indice === renglones.length - 1 && r.nombre === ""}
                        etiqueta={`Medicamento o material, renglón ${indice + 1}`}
                        placeholder="Busca en el almacén general o escribe el nombre"
                        texto={r.nombre}
                        elegido={producto}
                        onTexto={(texto) => {
                          cambiar(r.id, "nombre", texto);
                          // Si se cambia el texto, deja de ser el producto elegido
                          cambiar(r.id, "productoId", null);
                        }}
                        onElegir={(p) => cambiar(r.id, "productoId", p.id)}
                      />
                      {r.nombre ? (
                        <span className="mt-1 block text-body-sm text-on-surface-variant">
                          {producto
                            ? `${producto.categoria} · hay ${producto.existencia} ${producto.unidad} en el almacén general`
                            : "No está en el almacén general: se pedirá con este nombre."}
                          {pacienteId && (!producto || producto.precio === null)
                            ? " Sin precio: no se cargará solo a la cuenta."
                            : ""}
                        </span>
                      ) : null}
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
                  );
                })}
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
          La confirmación de que el material se recibió se hace desde el pedido,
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
