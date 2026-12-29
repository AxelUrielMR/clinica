"use client";

import { useState, useTransition, type FormEvent } from "react";
import { guardarTabulador } from "@/app/(panel)/zonas/actions";
import { Button } from "@/components/ui/button";
import { CAMPO, CARD } from "@/components/ui/estilos";
import { ErrorFormulario, Modal, useAviso } from "@/components/ui/modal";
import { dinero, formatoCantidad, type Tarifa, type UnidadTarifa } from "@/lib/cuentas-formato";

/** Encabezado de cantidad, sufijo del renglón y encabezado de precio. */
const TEXTOS: Record<UnidadTarifa, { cantidad: string; sufijo: string; precio: string }> = {
  hora: { cantidad: "Horas", sufijo: "h", precio: "Precio" },
  "litro-hora": { cantidad: "Litros por hora", sufijo: "L/h", precio: "Precio por hora" },
  ml: { cantidad: "Mililitros", sufijo: "ml", precio: "Precio" },
  servicio: { cantidad: "Servicios", sufijo: "serv.", precio: "Precio" },
  pieza: { cantidad: "Piezas", sufijo: "pzas", precio: "Precio" },
};

/** Tabuladores de la zona. Todos los ven; solo Dirección cambia los precios. */
export function Tabuladores({ tarifas, editable }: { tarifas: Tarifa[]; editable: boolean }) {
  const [editando, setEditando] = useState<Tarifa | null>(null);
  const [aviso, setAviso] = useAviso();

  if (tarifas.length === 0) return aviso;

  return (
    <section aria-labelledby="tabuladores-zona" className="flex flex-col gap-3">
      <div>
        <h2 id="tabuladores-zona" className="text-title-lg text-on-surface">
          Tabuladores
        </h2>
        <p className="text-body-sm text-on-surface-variant">
          Una cantidad intermedia se cobra con el renglón siguiente.
          {editable ? null : " Solo Dirección cambia los precios."}
        </p>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 sm:grid-cols-2 xl:grid-cols-3">
        {tarifas.map((tarifa) => {
          const textos = TEXTOS[tarifa.unidad];
          const conDia = tarifa.unidad === "litro-hora";
          return (
            <div key={tarifa.id} className={`${CARD} overflow-hidden`}>
              <div className="flex items-center justify-between gap-3 border-b border-outline-variant/60 px-5 py-3.5">
                <h3 className="text-label-lg text-on-surface">{tarifa.nombre}</h3>
                {editable ? (
                  <button
                    type="button"
                    onClick={() => setEditando(tarifa)}
                    aria-label={`Editar precios de ${tarifa.nombre}`}
                    className="shrink-0 text-label-md text-primary hover:underline"
                  >
                    Editar precios
                  </button>
                ) : null}
              </div>
              {tarifa.tabulador.length > 0 ? (
                <table className="w-full border-collapse text-left">
                  <thead className="bg-surface-container-low">
                    <tr>
                      <th scope="col" className="px-5 py-2 text-label-md text-on-surface-variant">
                        {textos.cantidad}
                      </th>
                      <th
                        scope="col"
                        className="px-5 py-2 text-right text-label-md text-on-surface-variant"
                      >
                        {textos.precio}
                      </th>
                      {conDia ? (
                        <th
                          scope="col"
                          className="px-5 py-2 text-right text-label-md text-on-surface-variant"
                        >
                          24 horas
                        </th>
                      ) : null}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/40">
                    {tarifa.tabulador.map((fila) => (
                      <tr key={fila.cantidad}>
                        <td className="px-5 py-2 text-body-md text-on-surface tabular-nums">
                          {formatoCantidad(fila.cantidad)} {textos.sufijo}
                        </td>
                        <td className="px-5 py-2 text-right text-body-md text-on-surface tabular-nums">
                          {dinero.format(fila.precio)}
                        </td>
                        {conDia ? (
                          <td className="px-5 py-2 text-right text-body-md text-on-surface tabular-nums">
                            {dinero.format(fila.precio_24h ?? 24 * fila.precio)}
                          </td>
                        ) : null}
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="px-5 py-4 text-body-md text-on-surface-variant">
                  Faltan los precios: todavía no se puede cargar.
                </p>
              )}
            </div>
          );
        })}
      </div>

      {editando ? (
        <TabuladorDialog
          key={editando.id}
          tarifa={editando}
          onClose={() => setEditando(null)}
          onDone={(mensaje) => {
            setEditando(null);
            setAviso(mensaje);
          }}
        />
      ) : null}
      {aviso}
    </section>
  );
}

type FilaEditada = { clave: number; cantidad: string; precio: string; precio24h: string };

function TabuladorDialog({
  tarifa,
  onClose,
  onDone,
}: {
  tarifa: Tarifa;
  onClose: () => void;
  onDone: (mensaje: string) => void;
}) {
  const textos = TEXTOS[tarifa.unidad];
  const conDia = tarifa.unidad === "litro-hora";
  const [filas, setFilas] = useState<FilaEditada[]>(() =>
    tarifa.tabulador.length > 0
      ? tarifa.tabulador.map((f, i) => ({
          clave: i,
          cantidad: String(f.cantidad),
          precio: String(f.precio),
          precio24h: String(f.precio_24h ?? ""),
        }))
      : // Vacío: propone 1 a 5, como la hoja de precios
        [1, 2, 3, 4, 5].map((n, i) => ({ clave: i, cantidad: String(n), precio: "", precio24h: "" })),
  );
  const [error, setError] = useState<string | null>(null);
  const [enviando, startTransition] = useTransition();

  const cambiar = (clave: number, cambio: Partial<FilaEditada>) =>
    setFilas((prev) => prev.map((f) => (f.clave === clave ? { ...f, ...cambio } : f)));

  const agregar = () =>
    setFilas((prev) => {
      const ultima = Number(prev.at(-1)?.cantidad ?? 0);
      return [
        ...prev,
        {
          clave: Math.max(-1, ...prev.map((f) => f.clave)) + 1,
          cantidad: String(Math.floor(ultima) + 1),
          precio: "",
          precio24h: "",
        },
      ];
    });

  const guardar = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const datos = new FormData(event.currentTarget);
    startTransition(async () => {
      const r = await guardarTabulador({ error: null }, datos);
      if (r.error) setError(r.error);
      else onDone(r.mensaje ?? "Tabulador guardado");
    });
  };

  return (
    <Modal
      titulo={`Tabulador: ${tarifa.nombre}`}
      descripcion="Precios en MXN, sin IVA. Los renglones sin precio no se guardan; los cargos ya registrados no cambian."
      onClose={onClose}
    >
      <form onSubmit={guardar} className="flex flex-col gap-4">
        <input type="hidden" name="id" value={tarifa.id} />
        <div
          className={`grid items-center gap-x-3 gap-y-2 ${
            conDia ? "grid-cols-[1fr_1fr_1fr_auto]" : "grid-cols-[1fr_1fr_auto]"
          }`}
        >
          <span className="text-label-md text-on-surface-variant">{textos.cantidad}</span>
          <span className="text-label-md text-on-surface-variant">{textos.precio}</span>
          {conDia ? <span className="text-label-md text-on-surface-variant">24 horas</span> : null}
          <span />
          {filas.map((fila, i) => (
            <div key={fila.clave} className="contents">
              <input
                name="cantidad"
                type="number"
                required
                min={0.01}
                step="0.01"
                value={fila.cantidad}
                onChange={(e) => cambiar(fila.clave, { cantidad: e.target.value })}
                aria-label={`${textos.cantidad}, renglón ${i + 1}`}
                className={`${CAMPO} tabular-nums`}
              />
              <input
                name="precio"
                type="number"
                min={0}
                step="0.01"
                value={fila.precio}
                onChange={(e) => cambiar(fila.clave, { precio: e.target.value })}
                placeholder="0.00"
                aria-label={`${textos.precio}, renglón ${i + 1}`}
                className={`${CAMPO} tabular-nums`}
              />
              {conDia ? (
                <input
                  name="precio_24h"
                  type="number"
                  min={0}
                  step="0.01"
                  value={fila.precio24h}
                  onChange={(e) => cambiar(fila.clave, { precio24h: e.target.value })}
                  placeholder="24 × hora"
                  aria-label={`24 horas, renglón ${i + 1}`}
                  className={`${CAMPO} tabular-nums`}
                />
              ) : null}
              <button
                type="button"
                onClick={() => setFilas((prev) => prev.filter((f) => f.clave !== fila.clave))}
                aria-label={`Quitar renglón ${i + 1}`}
                className="text-label-md text-error hover:underline"
              >
                Quitar
              </button>
            </div>
          ))}
        </div>
        <div>
          <Button variant="secondary" icon="add" onClick={agregar}>
            Agregar renglón
          </Button>
        </div>
        {/* Por ml solo hay en Quirófano */}
        {tarifa.unidad === "ml" ? null : (
          <label className="flex items-center gap-2 text-label-md text-on-surface">
            <input type="checkbox" name="todas" defaultChecked className="h-4 w-4 accent-primary" />
            Usar estos precios en todas las zonas que tienen este tabulador
          </label>
        )}

        <ErrorFormulario>{error}</ErrorFormulario>

        <div className="flex justify-end gap-2.5 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={enviando}>
            Cancelar
          </Button>
          <Button type="submit" icon="save" disabled={enviando} className="disabled:opacity-60">
            {enviando ? "Guardando…" : "Guardar tabulador"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
