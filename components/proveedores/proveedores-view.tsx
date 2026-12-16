"use client";

import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import {
  eliminarCotizacion,
  eliminarProveedor,
  guardarCotizacion,
  guardarProveedor,
  type EstadoAccion,
} from "@/app/(panel)/proveedores/actions";
import { Button } from "@/components/ui/button";
import { BOTON_PELIGRO, CAMPO, CARD } from "@/components/ui/estilos";
import { Icon } from "@/components/ui/icon";
import { Campo, ErrorFormulario, Modal, useAviso } from "@/components/ui/modal";
import { StatusBadge } from "@/components/ui/status-badge";
import { TableFooter, resumenPagina, usePaginacion } from "@/components/ui/table-footer";
import {
  agruparCotizaciones,
  ahorroPorcentaje,
  dineroMxn,
  type Cotizacion,
  type ProductoCotizado,
  type Proveedor,
} from "@/lib/proveedores-formato";

const CELL = "px-4 py-3.5";

/** Corre una Server Action con FormData y avisa el resultado. */
function useAccion(
  accion: (prev: EstadoAccion, datos: FormData) => Promise<EstadoAccion>,
  onDone: (mensaje: string) => void,
) {
  const [error, setError] = useState<string | null>(null);
  const [enviando, startTransition] = useTransition();
  const correr = (datos: FormData, porDefecto: string) =>
    startTransition(async () => {
      const r = await accion({ error: null }, datos);
      if (r.error) setError(r.error);
      else onDone(r.mensaje ?? porDefecto);
    });
  return { error, enviando, correr };
}

function entregaDe(c: Cotizacion, proveedor?: Proveedor) {
  const horas = c.entrega_horas ?? proveedor?.entrega_horas ?? null;
  return horas === null ? "—" : `${horas} hrs`;
}

/** Comparativa de cotizaciones y catálogo de proveedores. Solo Dirección. */
export function ProveedoresView({
  proveedores,
  cotizaciones,
  sugerencias,
  hoy,
}: {
  proveedores: Proveedor[];
  cotizaciones: Cotizacion[];
  /** Nombres de productos del inventario, para autocompletar */
  sugerencias: string[];
  /** YYYY-MM-DD, para la fecha de una cotización nueva */
  hoy: string;
}) {
  // undefined = cerrado; null = nuevo
  const [proveedorEditando, setProveedorEditando] = useState<Proveedor | null | undefined>(
    undefined,
  );
  const [cotizacionEditando, setCotizacionEditando] = useState<Cotizacion | null | undefined>(
    undefined,
  );
  const [aviso, setAviso] = useAviso();

  const porId = new Map(proveedores.map((p) => [p.id, p]));
  // Solo se comparan cotizaciones de proveedores activos
  const grupos = agruparCotizaciones(
    cotizaciones.filter((c) => porId.get(c.proveedor_id)?.activo),
  );
  const activos = proveedores.filter((p) => p.activo);
  const cotizacionesPorProveedor = new Map<number, number>();
  for (const c of cotizaciones) {
    cotizacionesPorProveedor.set(c.proveedor_id, (cotizacionesPorProveedor.get(c.proveedor_id) ?? 0) + 1);
  }

  const cerrar = (mensaje: string) => {
    setProveedorEditando(undefined);
    setCotizacionEditando(undefined);
    setAviso(mensaje);
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-end gap-2.5">
        <Button variant="secondary" icon="add" onClick={() => setProveedorEditando(null)}>
          Nuevo proveedor
        </Button>
        <Button
          icon="receipt_long"
          onClick={() => setCotizacionEditando(null)}
          disabled={activos.length === 0}
          className="disabled:opacity-60"
          title={activos.length === 0 ? "Primero agrega un proveedor" : undefined}
        >
          Nueva cotización
        </Button>
      </div>

      <Comparativa
        grupos={grupos}
        porId={porId}
        hayProveedores={activos.length > 0}
        onEditar={setCotizacionEditando}
      />

      <Catalogo
        proveedores={proveedores}
        cotizacionesPorProveedor={cotizacionesPorProveedor}
        onEditar={setProveedorEditando}
      />

      {proveedorEditando !== undefined ? (
        <ProveedorDialog
          key={proveedorEditando?.id ?? "nuevo"}
          proveedor={proveedorEditando}
          cotizaciones={proveedorEditando ? (cotizacionesPorProveedor.get(proveedorEditando.id) ?? 0) : 0}
          onClose={() => setProveedorEditando(undefined)}
          onDone={cerrar}
        />
      ) : null}

      {cotizacionEditando !== undefined ? (
        <CotizacionDialog
          key={cotizacionEditando?.id ?? "nueva"}
          cotizacion={cotizacionEditando}
          proveedores={proveedores.filter(
            (p) => p.activo || p.id === cotizacionEditando?.proveedor_id,
          )}
          sugerencias={[...new Set([...sugerencias, ...grupos.map((g) => g.producto)])].sort(
            (a, b) => a.localeCompare(b, "es"),
          )}
          hoy={hoy}
          onClose={() => setCotizacionEditando(undefined)}
          onDone={cerrar}
        />
      ) : null}

      {aviso}
    </>
  );
}

// Comparativa -----------------------------------------------------------------

function Comparativa({
  grupos,
  porId,
  hayProveedores,
  onEditar,
}: {
  grupos: ProductoCotizado[];
  porId: Map<number, Proveedor>;
  hayProveedores: boolean;
  onEditar: (c: Cotizacion) => void;
}) {
  const [elegida, setElegida] = useState<string | undefined>(undefined);
  const filas = grupos.flatMap((g) => g.cotizaciones.map((c, i) => ({ grupo: g, c, mejor: i === 0 })));
  const [visibles, paginacion] = usePaginacion(filas);
  const seleccionado = grupos.find((g) => g.clave === elegida) ?? grupos[0];

  return (
    <section aria-labelledby="comparativa" className="flex flex-col gap-3">
      <div>
        <h2 id="comparativa" className="text-title-lg text-on-surface">
          Comparativa de cotizaciones
        </h2>
        <p className="text-body-sm text-on-surface-variant">
          Las cotizaciones con el mismo nombre de producto se comparan; la más barata queda como
          recomendada. Precios sin IVA.
        </p>
      </div>

      {filas.length === 0 ? (
        <p className={`${CARD} p-6 text-body-md text-on-surface-variant`}>
          {hayProveedores
            ? "Todavía no hay cotizaciones. Usa “Nueva cotización” para registrar la primera."
            : "Primero agrega un proveedor con “Nuevo proveedor”; después registra lo que te cotiza."}
        </p>
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
          <div className={`${CARD} min-w-0 overflow-hidden`}>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead className="border-b border-outline-variant/60 bg-surface-container-low">
                  <tr>
                    {["Producto", "Proveedor", "Precio unitario", "Entrega", "Calificación", "Evaluación"].map(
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
                    <th scope="col" className={`${CELL} text-right text-label-md text-on-surface-variant`}>
                      Acciones
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/40">
                  {visibles.map(({ grupo, c, mejor }) => {
                    const proveedor = porId.get(c.proveedor_id);
                    const unico = grupo.cotizaciones.length === 1;
                    return (
                      <tr
                        key={c.id}
                        onClick={() => setElegida(grupo.clave)}
                        className={`cursor-pointer transition-colors ${
                          mejor && !unico
                            ? "bg-success-container/30 hover:bg-success-container/50"
                            : "hover:bg-surface-container-low/60"
                        }`}
                      >
                        <td className={CELL}>
                          {/* El botón hace la fila accesible por teclado */}
                          <button
                            type="button"
                            onClick={() => setElegida(grupo.clave)}
                            aria-pressed={grupo.clave === seleccionado?.clave}
                            title="Ver la mejor opción de este producto"
                            className={`text-left text-body-md ${
                              mejor ? "font-medium text-on-surface" : "text-on-surface-variant"
                            }`}
                          >
                            {c.producto}
                          </button>
                          {c.presentacion ? (
                            <span className="block text-body-sm text-on-surface-variant">
                              {c.presentacion}
                            </span>
                          ) : null}
                        </td>
                        <td className={`${CELL} text-body-md text-on-surface`}>{proveedor?.nombre}</td>
                        <td
                          className={`${CELL} text-body-md whitespace-nowrap tabular-nums ${
                            mejor ? "font-semibold text-on-surface" : "text-on-surface-variant"
                          }`}
                        >
                          {dineroMxn.format(c.precio)}
                          <span className="text-body-sm font-normal text-on-surface-variant"> / {c.unidad}</span>
                        </td>
                        <td className={`${CELL} text-body-md whitespace-nowrap text-on-surface-variant tabular-nums`}>
                          {entregaDe(c, proveedor)}
                        </td>
                        <td className={`${CELL} whitespace-nowrap`}>
                          {proveedor?.calificacion !== null && proveedor?.calificacion !== undefined ? (
                            <span className="inline-flex items-center gap-1 text-label-md text-on-surface tabular-nums">
                              <Icon name="star" filled className="text-[16px] text-warning" />
                              <span className="sr-only">Calificación: </span>
                              {proveedor.calificacion.toFixed(1)}
                            </span>
                          ) : (
                            <span className="text-body-sm text-outline">—</span>
                          )}
                        </td>
                        <td className={`${CELL} whitespace-nowrap`}>
                          {unico ? (
                            <span className="text-body-sm text-outline">Única cotización</span>
                          ) : mejor ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-success-container px-2.5 py-1 text-label-md text-on-success-container">
                              <Icon name="verified" className="text-[14px]" />
                              Recomendado
                            </span>
                          ) : (
                            <span className="text-body-sm text-outline">Alternativa</span>
                          )}
                        </td>
                        <td className={`${CELL} text-right`}>
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              onEditar(c);
                            }}
                            aria-label={`Editar cotización de ${proveedor?.nombre} para ${c.producto}`}
                            className="text-label-md text-primary hover:underline"
                          >
                            Editar
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <TableFooter
              summary={resumenPagina(paginacion, ["cotización", "cotizaciones"])}
              paginacion={paginacion}
            />
          </div>

          {seleccionado ? <MejorOpcion grupo={seleccionado} porId={porId} /> : null}
        </div>
      )}
    </section>
  );
}

function MejorOpcion({ grupo, porId }: { grupo: ProductoCotizado; porId: Map<number, Proveedor> }) {
  const ganadora = grupo.cotizaciones[0];
  const maximo = Math.max(...grupo.cotizaciones.map((c) => c.precio));
  const ahorro = ahorroPorcentaje(grupo);

  return (
    <aside aria-live="polite" className={`${CARD} flex flex-col gap-5 p-6`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-title-md text-on-surface">Mejor opción por producto</h3>
          <p className="text-body-sm text-on-surface-variant">
            {grupo.producto}
            {ganadora.presentacion ? ` (${ganadora.presentacion})` : ""}
          </p>
        </div>
        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-success-container text-on-success-container">
          <Icon name="verified" />
        </span>
      </div>

      <div className="flex flex-col gap-2 rounded-md border border-success/30 bg-success-container/50 p-4">
        <span className="text-label-sm text-on-success-container uppercase">
          {grupo.cotizaciones.length > 1 ? "Proveedor más barato" : "Única cotización"}
        </span>
        <p className="text-title-md text-on-surface">{porId.get(ganadora.proveedor_id)?.nombre}</p>
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <span className="text-body-sm text-on-surface-variant tabular-nums">
            {dineroMxn.format(ganadora.precio)} MXN / {ganadora.unidad}
          </span>
          {ahorro > 0 ? (
            <span className="text-label-md whitespace-nowrap text-success">
              Ahorro {ahorro.toFixed(1)}%
            </span>
          ) : null}
        </div>
      </div>

      {grupo.cotizaciones.length > 1 ? (
        <div className="flex flex-col gap-3">
          <h4 className="text-label-lg text-on-surface">Comparativa de precios</h4>
          {grupo.cotizaciones.map((c, index) => {
            const mejor = index === 0;
            return (
              <div key={c.id} className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-3">
                  <span
                    className={`text-body-sm ${mejor ? "font-medium text-on-surface" : "text-on-surface-variant"}`}
                  >
                    {porId.get(c.proveedor_id)?.nombre}
                  </span>
                  <span
                    className={`text-label-md tabular-nums ${mejor ? "text-success" : "text-on-surface-variant"}`}
                  >
                    {dineroMxn.format(c.precio)}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-container-low">
                  <div
                    className={`h-full rounded-full ${mejor ? "bg-success" : "bg-primary"}`}
                    style={{ width: `${maximo ? (c.precio / maximo) * 100 : 100}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-body-sm text-on-surface-variant">
          Registra la cotización de otro proveedor para este producto y se comparan aquí.
        </p>
      )}
    </aside>
  );
}

// Catálogo --------------------------------------------------------------------

function Catalogo({
  proveedores,
  cotizacionesPorProveedor,
  onEditar,
}: {
  proveedores: Proveedor[];
  cotizacionesPorProveedor: Map<number, number>;
  onEditar: (p: Proveedor) => void;
}) {
  const [visibles, paginacion] = usePaginacion(proveedores);

  return (
    <section aria-labelledby="catalogo-proveedores" className="flex flex-col gap-3">
      <h2 id="catalogo-proveedores" className="text-title-lg text-on-surface">
        Proveedores
      </h2>
      {proveedores.length === 0 ? (
        <p className={`${CARD} p-6 text-body-md text-on-surface-variant`}>
          Todavía no hay proveedores registrados.
        </p>
      ) : (
        <div className={`${CARD} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead className="border-b border-outline-variant/60 bg-surface-container-low">
                <tr>
                  {["Proveedor", "Contacto", "Entrega habitual", "Calificación", "Cotizaciones", "Estado"].map(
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
                  <th scope="col" className={`${CELL} text-right text-label-md text-on-surface-variant`}>
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/40">
                {visibles.map((p) => (
                  <tr key={p.id} className="transition-colors hover:bg-surface-container-low/60">
                    <td className={`${CELL} text-body-md font-medium text-on-surface`}>{p.nombre}</td>
                    <td className={`${CELL} text-body-sm text-on-surface-variant`}>
                      {[p.contacto, p.telefono, p.correo].filter(Boolean).join(" · ") || "—"}
                    </td>
                    <td className={`${CELL} text-body-md text-on-surface-variant tabular-nums`}>
                      {p.entrega_horas === null ? "—" : `${p.entrega_horas} hrs`}
                    </td>
                    <td className={`${CELL} text-body-md text-on-surface-variant tabular-nums`}>
                      {p.calificacion === null ? "—" : p.calificacion.toFixed(1)}
                    </td>
                    <td className={`${CELL} text-body-md text-on-surface-variant tabular-nums`}>
                      {cotizacionesPorProveedor.get(p.id) ?? 0}
                    </td>
                    <td className={`${CELL} whitespace-nowrap`}>
                      <StatusBadge compact tone={p.activo ? "success" : "neutral"}>
                        {p.activo ? "Activo" : "Inactivo"}
                      </StatusBadge>
                    </td>
                    <td className={`${CELL} text-right`}>
                      <button
                        type="button"
                        onClick={() => onEditar(p)}
                        aria-label={`Editar ${p.nombre}`}
                        className="text-label-md text-primary hover:underline"
                      >
                        Editar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <TableFooter
            summary={resumenPagina(paginacion, ["proveedor", "proveedores"])}
            paginacion={paginacion}
          />
        </div>
      )}
    </section>
  );
}

// Diálogos --------------------------------------------------------------------

function PieDialogo({
  existe,
  enviando,
  borrando,
  textoGuardar,
  confirmacion,
  onEliminar,
}: {
  existe: boolean;
  enviando: boolean;
  borrando: boolean;
  textoGuardar: string;
  confirmacion: ReactNode;
  onEliminar: () => void;
}) {
  const [confirmando, setConfirmando] = useState(false);

  if (confirmando) {
    return (
      <div className="flex flex-col gap-3 rounded-md bg-error-container/40 p-3.5">
        <p className="text-body-sm text-on-surface">{confirmacion}</p>
        <div className="flex justify-end gap-2.5">
          <Button variant="secondary" onClick={() => setConfirmando(false)} disabled={enviando}>
            Cancelar
          </Button>
          <Button icon="delete" onClick={onEliminar} disabled={enviando} className={BOTON_PELIGRO}>
            {borrando ? "Eliminando…" : "Eliminar"}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
      {existe ? (
        <Button variant="secondary" icon="delete" onClick={() => setConfirmando(true)}>
          Eliminar
        </Button>
      ) : (
        <span />
      )}
      <Button type="submit" icon="save" disabled={enviando} className="disabled:opacity-60">
        {enviando && !borrando ? "Guardando…" : textoGuardar}
      </Button>
    </div>
  );
}

function ProveedorDialog({
  proveedor,
  cotizaciones,
  onClose,
  onDone,
}: {
  proveedor: Proveedor | null;
  cotizaciones: number;
  onClose: () => void;
  onDone: (mensaje: string) => void;
}) {
  const guardado = useAccion(guardarProveedor, onDone);
  const borrado = useAccion(eliminarProveedor, onDone);

  const guardar = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    guardado.correr(new FormData(event.currentTarget), "Proveedor guardado");
  };
  const eliminar = () => {
    if (!proveedor) return;
    const datos = new FormData();
    datos.set("id", String(proveedor.id));
    borrado.correr(datos, "Proveedor eliminado");
  };

  return (
    <Modal titulo={proveedor ? "Editar proveedor" : "Nuevo proveedor"} onClose={onClose} ancho="max-w-xl">
      <form onSubmit={guardar} className="flex flex-col gap-4">
        {proveedor ? <input type="hidden" name="id" value={proveedor.id} /> : null}
        <Campo etiqueta="Nombre">
          <input
            name="nombre"
            required
            autoComplete="off"
            defaultValue={proveedor?.nombre}
            placeholder="Ej. MedSupply México"
            className={CAMPO}
          />
        </Campo>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Campo etiqueta="Contacto" opcional>
            <input name="contacto" autoComplete="off" defaultValue={proveedor?.contacto} className={CAMPO} />
          </Campo>
          <Campo etiqueta="Teléfono" opcional>
            <input
              name="telefono"
              type="tel"
              autoComplete="off"
              defaultValue={proveedor?.telefono}
              className={CAMPO}
            />
          </Campo>
          <Campo etiqueta="Correo" opcional className="sm:col-span-2">
            <input
              name="correo"
              type="email"
              autoComplete="off"
              defaultValue={proveedor?.correo}
              className={CAMPO}
            />
          </Campo>
          <Campo etiqueta="Entrega habitual (horas)" opcional>
            <input
              name="entrega_horas"
              type="number"
              min={0}
              step={1}
              defaultValue={proveedor?.entrega_horas ?? ""}
              placeholder="24"
              className={`${CAMPO} tabular-nums`}
            />
          </Campo>
          <Campo etiqueta="Calificación (0 a 5)" opcional>
            <input
              name="calificacion"
              type="number"
              min={0}
              max={5}
              step={0.1}
              defaultValue={proveedor?.calificacion ?? ""}
              placeholder="4.5"
              className={`${CAMPO} tabular-nums`}
            />
          </Campo>
        </div>
        <Campo etiqueta="Notas" opcional>
          <textarea name="notas" rows={2} defaultValue={proveedor?.notas} className={CAMPO} />
        </Campo>
        <label className="flex items-center gap-2 text-label-md text-on-surface">
          <input
            type="checkbox"
            name="activo"
            defaultChecked={proveedor?.activo ?? true}
            className="h-4 w-4 accent-primary"
          />
          Activo (sus cotizaciones entran en la comparativa)
        </label>

        <ErrorFormulario>{guardado.error ?? borrado.error}</ErrorFormulario>

        <PieDialogo
          existe={proveedor !== null}
          enviando={guardado.enviando || borrado.enviando}
          borrando={borrado.enviando}
          textoGuardar={proveedor ? "Guardar cambios" : "Agregar proveedor"}
          confirmacion={
            <>
              ¿Eliminar <strong>{proveedor?.nombre}</strong>
              {cotizaciones > 0
                ? ` y sus ${cotizaciones} ${cotizaciones === 1 ? "cotización" : "cotizaciones"}`
                : ""}
              ? Si solo ya no le compras, mejor desmarca “Activo”.
            </>
          }
          onEliminar={eliminar}
        />
      </form>
    </Modal>
  );
}

function CotizacionDialog({
  cotizacion,
  proveedores,
  sugerencias,
  hoy,
  onClose,
  onDone,
}: {
  cotizacion: Cotizacion | null;
  proveedores: Proveedor[];
  sugerencias: string[];
  hoy: string;
  onClose: () => void;
  onDone: (mensaje: string) => void;
}) {
  const guardado = useAccion(guardarCotizacion, onDone);
  const borrado = useAccion(eliminarCotizacion, onDone);

  const guardar = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    guardado.correr(new FormData(event.currentTarget), "Cotización guardada");
  };
  const eliminar = () => {
    if (!cotizacion) return;
    const datos = new FormData();
    datos.set("id", String(cotizacion.id));
    borrado.correr(datos, "Cotización eliminada");
  };

  return (
    <Modal
      titulo={cotizacion ? "Editar cotización" : "Nueva cotización"}
      descripcion="Escribe el producto igual en cada proveedor para que se comparen."
      onClose={onClose}
      ancho="max-w-xl"
    >
      <form onSubmit={guardar} className="flex flex-col gap-4">
        {cotizacion ? <input type="hidden" name="id" value={cotizacion.id} /> : null}
        <Campo etiqueta="Proveedor">
          <select
            name="proveedor_id"
            required
            defaultValue={cotizacion?.proveedor_id ?? ""}
            className={CAMPO}
          >
            <option value="" disabled>
              Elige un proveedor…
            </option>
            {proveedores.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre}
              </option>
            ))}
          </select>
        </Campo>
        <Campo etiqueta="Producto" ayuda="Puedes elegir uno del inventario o escribir otro.">
          <input
            name="producto"
            required
            list="productos-cotizables"
            autoComplete="off"
            defaultValue={cotizacion?.producto}
            placeholder="Ej. Guantes estériles N.º 7.5"
            className={CAMPO}
          />
          <datalist id="productos-cotizables">
            {sugerencias.map((nombre) => (
              <option key={nombre} value={nombre} />
            ))}
          </datalist>
        </Campo>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Campo etiqueta="Presentación" opcional>
            <input
              name="presentacion"
              autoComplete="off"
              defaultValue={cotizacion?.presentacion}
              placeholder="Ej. caja c/50"
              className={CAMPO}
            />
          </Campo>
          <Campo etiqueta="Se compra por">
            <input
              name="unidad"
              required
              autoComplete="off"
              defaultValue={cotizacion?.unidad ?? "pza"}
              placeholder="caja, pza, frasco…"
              className={CAMPO}
            />
          </Campo>
          <Campo etiqueta="Precio unitario (MXN, sin IVA)">
            <input
              name="precio"
              type="number"
              required
              min={0}
              step="0.01"
              defaultValue={cotizacion?.precio}
              placeholder="0.00"
              className={`${CAMPO} tabular-nums`}
            />
          </Campo>
          <Campo etiqueta="Entrega (horas)" opcional ayuda="Vacío = la habitual del proveedor.">
            <input
              name="entrega_horas"
              type="number"
              min={0}
              step={1}
              defaultValue={cotizacion?.entrega_horas ?? ""}
              className={`${CAMPO} tabular-nums`}
            />
          </Campo>
          <Campo etiqueta="Fecha de la cotización">
            <input
              name="fecha"
              type="date"
              required
              defaultValue={cotizacion?.fecha ?? hoy}
              className={CAMPO}
            />
          </Campo>
        </div>
        <Campo etiqueta="Notas" opcional>
          <textarea name="notas" rows={2} defaultValue={cotizacion?.notas} className={CAMPO} />
        </Campo>

        <ErrorFormulario>{guardado.error ?? borrado.error}</ErrorFormulario>

        <PieDialogo
          existe={cotizacion !== null}
          enviando={guardado.enviando || borrado.enviando}
          borrando={borrado.enviando}
          textoGuardar={cotizacion ? "Guardar cambios" : "Agregar cotización"}
          confirmacion={
            <>
              ¿Eliminar esta cotización de <strong>{cotizacion?.producto}</strong>?
            </>
          }
          onEliminar={eliminar}
        />
      </form>
    </Modal>
  );
}
