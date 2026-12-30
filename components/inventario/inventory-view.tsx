"use client";

import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type ChangeEvent,
  type ComponentProps,
  type FormEvent,
} from "react";
import { useSearchParams } from "next/navigation";
import {
  eliminarProducto,
  guardarProducto,
  importarProductos,
} from "@/app/(panel)/inventario/actions";
import { PageHeader } from "@/components/layout/page-header";
import { Button, ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { StatusBadge, type BadgeTone } from "@/components/ui/status-badge";
import { TableFooter, resumenPagina, usePaginacion } from "@/components/ui/table-footer";
import { decodeCsv, parseInventoryCsv } from "@/lib/inventory-csv";
import {
  CATEGORIAS,
  estadoStock,
  type EstadoStock,
  type Producto,
} from "@/lib/inventario-formato";
import { coincide } from "@/lib/texto";
import type { Zona } from "@/lib/zonas";

const STATUS: Record<EstadoStock, { label: string; tone: BadgeTone; stockClassName: string }> = {
  ok: { label: "OK", tone: "success", stockClassName: "text-on-surface" },
  bajo: { label: "Bajo", tone: "warning", stockClassName: "font-semibold text-warning" },
  critico: { label: "Crítico", tone: "error", stockClassName: "font-semibold text-error" },
  sobre: { label: "Sobre stock", tone: "info", stockClassName: "font-semibold text-primary" },
};

/** "alertas" = todo lo que no está OK (bajo, crítico o sobre stock). */
type StatusFilter = EstadoStock | "todos" | "alertas";

const STATUS_CHIPS: { value: StatusFilter; label: string }[] = [
  { value: "todos", label: "Todos" },
  { value: "ok", label: "OK" },
  { value: "bajo", label: "Bajo" },
  { value: "critico", label: "Crítico" },
  { value: "sobre", label: "Sobre stock" },
];

const money = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });

const CARD =
  "rounded-lg border border-outline-variant/60 bg-surface-container-lowest shadow-sm";
const CELL = "px-5 py-3.5";
const FIELD =
  "rounded-control border border-outline-variant bg-surface-container-lowest px-3 py-2 text-body-md text-on-surface outline-none placeholder:text-outline focus:border-primary disabled:bg-surface-container-low disabled:text-on-surface-variant";

export function InventoryView({
  productos,
  stockZonas,
  zonas,
  zonaActual,
  esDireccion,
  pedidosPendientes,
}: {
  /** El inventario que la cuenta modifica: su zona o el almacén general */
  productos: Producto[];
  /** Dirección: el stock de todas las zonas, solo para consulta */
  stockZonas: Producto[];
  zonas: Zona[];
  /** La zona de la cuenta; null = Dirección (almacén general) */
  zonaActual: Zona | null;
  esDireccion: boolean;
  /** Pedidos a Dirección que esperan autorización */
  pedidosPendientes: number;
}) {
  const [categoryFilter, setCategoryFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("todos");
  const [toast, setToast] = useState<string | null>(null);
  // undefined = diálogo cerrado; null = producto nuevo
  const [editando, setEditando] = useState<Producto | null | undefined>(undefined);
  const [importando, startImport] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);
  // Lo que se escribe en el buscador del topbar
  const busqueda = useSearchParams().get("q") ?? "";

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  const zoneName = new Map(zonas.map((zona) => [zona.slug, zona.nombre_corto]));
  const alertCount = productos.filter((p) => estadoStock(p) !== "ok").length;

  const filtrados = productos.filter((p) => {
    const status = estadoStock(p);
    if (categoryFilter && p.categoria !== categoryFilter) return false;
    if (!coincide(`${p.codigo} ${p.nombre} ${p.categoria}`, busqueda)) return false;
    if (statusFilter === "alertas") return status !== "ok";
    return statusFilter === "todos" || status === statusFilter;
  });
  const [visible, paginacion] = usePaginacion(
    filtrados,
    `${categoryFilter}|${statusFilter}|${busqueda}`,
  );

  const importCsv = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    const result = parseInventoryCsv(decodeCsv(await file.arrayBuffer()), zonas);
    input.value = ""; // permite volver a elegir el mismo archivo
    if (result.error) return setToast(result.error);
    if (result.items.length === 0) return setToast("El CSV no trae productos válidos.");

    startImport(async () => {
      const respuesta = await importarProductos(result.items);
      if (respuesta.error) return setToast(respuesta.error);
      const notes = [respuesta.mensaje];
      if (result.skipped > 0) {
        notes.push(
          `${result.skipped} ${result.skipped === 1 ? "fila omitida" : "filas omitidas"} (sin nombre o categoría válida)`,
        );
      }
      if (result.guessed > 0) notes.push("categorías deducidas del nombre: revísalas");
      setToast(notes.join(" · "));
    });
  };

  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: "Inicio", href: "/" }, { label: "Inventario" }]}
        title={zonaActual ? `Inventario de ${zonaActual.nombre}` : "Inventario del almacén general"}
        actions={
          <>
            <Button
              variant="secondary"
              icon="warning"
              aria-pressed={statusFilter === "alertas"}
              onClick={() =>
                setStatusFilter((current) => (current === "alertas" ? "todos" : "alertas"))
              }
              className={statusFilter === "alertas" ? "border-primary! bg-primary-container!" : ""}
            >
              Alertas ({alertCount})
            </Button>
            <Button
              variant="secondary"
              icon="upload"
              disabled={importando}
              onClick={() => fileRef.current?.click()}
              className="disabled:opacity-60"
            >
              {importando ? "Importando…" : "Importar CSV"}
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
              onChange={importCsv}
              className="hidden"
              aria-label="Archivo CSV de inventario"
            />
            <ButtonLink href="/inventario/pedidos" variant="secondary" icon="receipt_long">
              {esDireccion ? "Pedidos de las zonas" : "Mis pedidos"}
              {pedidosPendientes > 0 ? ` (${pedidosPendientes} pendientes)` : ""}
            </ButtonLink>
            {esDireccion ? null : (
              <ButtonLink href="/inventario/pedidos/nuevo" variant="secondary" icon="send">
                Pedir a Dirección
              </ButtonLink>
            )}
            <Button icon="add" onClick={() => setEditando(null)}>
              Nuevo producto
            </Button>
          </>
        }
      />

      <section
        aria-label="Filtros de inventario"
        className={`${CARD} flex flex-wrap items-center justify-between gap-4 p-4`}
      >
        <div className="flex flex-wrap items-center gap-3">
          <Select
            aria-label="Filtrar por categoría"
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
          >
            <option value="">Todas las categorías</option>
            {CATEGORIAS.map((categoria) => (
              <option key={categoria}>{categoria}</option>
            ))}
          </Select>
        </div>

        <div role="group" aria-label="Filtrar por estado" className="flex flex-wrap items-center gap-2">
          {STATUS_CHIPS.map(({ value, label }) => {
            const active = statusFilter === value;
            return (
              <button
                key={value}
                type="button"
                aria-pressed={active}
                onClick={() => setStatusFilter(value)}
                className={`inline-flex items-center rounded-full border px-3.5 py-1.5 text-label-md transition-colors ${
                  active
                    ? "border-primary bg-primary-container text-on-primary-container"
                    : "border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-low"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </section>

      <div className={`${CARD} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead className="border-b border-outline-variant/60 bg-surface-container-low">
              <tr>
                {[
                  "Producto",
                  "Categoría",
                  "Stock actual",
                  "Stock mínimo",
                  "Costo de compra",
                  "Precio de venta",
                  "Zona asignada",
                  "Estado",
                ].map((heading) => (
                  <th
                    key={heading}
                    scope="col"
                    className={`${CELL} text-label-md whitespace-nowrap text-on-surface-variant`}
                  >
                    {heading}
                  </th>
                ))}
                <th scope="col" className={`${CELL} text-right text-label-md text-on-surface-variant`}>
                  Acciones
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/40">
              {visible.map((p) => {
                const status = estadoStock(p);
                return (
                  <tr key={p.id} className="transition-colors hover:bg-surface-container-low/60">
                    <td className={CELL}>
                      <p className="text-body-md font-medium text-on-surface">{p.nombre}</p>
                      <span className="font-mono text-mono-sm text-outline">{p.codigo}</span>
                    </td>
                    <td className={`${CELL} text-body-md text-on-surface-variant`}>{p.categoria}</td>
                    <td
                      className={`${CELL} text-body-md whitespace-nowrap tabular-nums ${STATUS[status].stockClassName}`}
                    >
                      {p.existencia} {p.unidad}
                    </td>
                    <td
                      className={`${CELL} text-body-md whitespace-nowrap text-on-surface-variant tabular-nums`}
                    >
                      {p.minimo} {p.unidad}
                      {p.maximo !== null ? (
                        <span className="block text-body-sm">máx. {p.maximo}</span>
                      ) : null}
                    </td>
                    <td
                      className={`${CELL} text-body-md whitespace-nowrap text-on-surface-variant tabular-nums`}
                    >
                      {p.costo === null ? "—" : money.format(p.costo)}
                    </td>
                    <td className={`${CELL} text-body-md whitespace-nowrap text-on-surface tabular-nums`}>
                      {p.precio === null ? "—" : money.format(p.precio)}
                      {p.precio !== null && p.categoria === "Material" ? (
                        <span className="ml-1 text-body-sm text-on-surface-variant">+ IVA</span>
                      ) : null}
                    </td>
                    <td className={`${CELL} text-body-md text-on-surface-variant`}>
                      {p.zona_slug ? (zoneName.get(p.zona_slug) ?? "—") : "Almacén general"}
                    </td>
                    <td className={`${CELL} whitespace-nowrap`}>
                      <StatusBadge compact tone={STATUS[status].tone}>
                        {STATUS[status].label}
                      </StatusBadge>
                    </td>
                    <td className={`${CELL} text-right whitespace-nowrap`}>
                      {status === "bajo" || status === "critico" ? (
                        <button
                          type="button"
                          onClick={() => setEditando(p)}
                          aria-label={`Reabastecer ${p.nombre}`}
                          className="mr-3 text-label-md text-primary hover:underline"
                        >
                          Reabastecer
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => setEditando(p)}
                        aria-label={`Editar ${p.nombre}`}
                        className="text-label-md text-on-surface-variant hover:text-on-surface"
                      >
                        Editar
                      </button>
                    </td>
                  </tr>
                );
              })}
              {visible.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-5 py-10 text-center text-body-md text-on-surface-variant">
                    {productos.length === 0
                      ? zonaActual
                        ? "Esta zona todavía no tiene productos asignados."
                        : "El almacén general está vacío. Importa un CSV o registra un producto."
                      : "Ningún producto coincide con los filtros."}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <TableFooter
          summary={resumenPagina(paginacion, ["producto", "productos"], productos.length)}
          paginacion={paginacion}
        />
      </div>

      {esDireccion ? (
        <StockZonas productos={stockZonas} zoneName={zoneName} busqueda={busqueda} />
      ) : null}

      {editando !== undefined ? (
        <ProductoDialog
          // Un diálogo nuevo por producto: limpia errores y confirmaciones
          key={editando?.id ?? "nuevo"}
          producto={editando}
          nombreArea={zonaActual?.nombre ?? "Almacén general"}
          onClose={() => setEditando(undefined)}
          onDone={(mensaje) => {
            setEditando(undefined);
            setToast(mensaje);
          }}
        />
      ) : null}

      <div role="status" className="fixed right-6 bottom-6 z-30">
        {toast ? (
          <div className="flex items-center gap-3 rounded-md bg-inverse-surface px-4 py-3 text-inverse-on-surface shadow-lg">
            <Icon name="check_circle" className="text-[20px] text-inverse-primary" />
            <span className="text-body-md">{toast}</span>
          </div>
        ) : null}
      </div>
    </>
  );
}

/** Para Dirección: el stock de cada zona. Solo lectura: nada se edita aquí. */
function StockZonas({
  productos,
  zoneName,
  busqueda,
}: {
  productos: Producto[];
  zoneName: Map<string, string>;
  busqueda: string;
}) {
  const [zona, setZona] = useState("");
  const [tipo, setTipo] = useState("");
  const filtrados = productos.filter((p) => {
    if (zona && p.zona_slug !== zona) return false;
    const estado = estadoStock(p);
    if (tipo && estado === "ok") return false;
    if (tipo === "falta" && estado === "sobre") return false;
    if (tipo === "sobre" && estado !== "sobre") return false;
    return coincide(`${p.codigo} ${p.nombre} ${p.categoria}`, busqueda);
  });
  const [visible, paginacion] = usePaginacion(filtrados, `${zona}|${tipo}|${busqueda}`);
  const alertas = productos.filter((p) => estadoStock(p) !== "ok").length;

  return (
    <section aria-labelledby="stock-zonas" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="stock-zonas" className="text-title-lg text-on-surface">
            Stock de las zonas
          </h2>
          <p className="text-body-sm text-on-surface-variant">
            Solo consulta: cada zona modifica su propio stock. {alertas}{" "}
            {alertas === 1 ? "producto" : "productos"} con faltante o sobre stock.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Select
            aria-label="Filtrar stock por zona"
            value={zona}
            onChange={(event) => setZona(event.target.value)}
          >
            <option value="">Todas las zonas</option>
            {[...zoneName].map(([slug, nombre]) => (
              <option key={slug} value={slug}>
                {nombre}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Filtrar stock de las zonas por estado"
            value={tipo}
            onChange={(event) => setTipo(event.target.value)}
          >
            <option value="">Todo el stock</option>
            <option value="alertas">Faltantes y sobre stock</option>
            <option value="falta">Solo faltantes</option>
            <option value="sobre">Solo sobre stock</option>
          </Select>
        </div>
      </div>

      <div className={`${CARD} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead className="border-b border-outline-variant/60 bg-surface-container-low">
              <tr>
                {["Zona", "Producto", "Stock actual", "Mínimo", "Máximo", "Estado"].map((titulo) => (
                  <th
                    key={titulo}
                    scope="col"
                    className={`${CELL} text-label-md whitespace-nowrap text-on-surface-variant`}
                  >
                    {titulo}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/40">
              {visible.map((p) => {
                const estado = STATUS[estadoStock(p)];
                return (
                  <tr key={p.id} className="text-body-md">
                    <td className={`${CELL} text-on-surface-variant`}>
                      {zoneName.get(p.zona_slug ?? "") ?? p.zona_slug}
                    </td>
                    <td className={`${CELL} font-medium text-on-surface`}>{p.nombre}</td>
                    <td
                      className={`${CELL} whitespace-nowrap tabular-nums ${estado.stockClassName}`}
                    >
                      {p.existencia} {p.unidad}
                    </td>
                    <td className={`${CELL} text-on-surface-variant tabular-nums`}>{p.minimo}</td>
                    <td className={`${CELL} text-on-surface-variant tabular-nums`}>
                      {p.maximo ?? "—"}
                    </td>
                    <td className={`${CELL} whitespace-nowrap`}>
                      <StatusBadge compact tone={estado.tone}>
                        {estado.label}
                      </StatusBadge>
                    </td>
                  </tr>
                );
              })}
              {visible.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-10 text-center text-body-md text-on-surface-variant"
                  >
                    {productos.length === 0
                      ? "Las zonas todavía no tienen productos en su stock."
                      : "Ningún producto coincide con los filtros."}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <TableFooter
          summary={resumenPagina(paginacion, ["producto", "productos"], productos.length)}
          paginacion={paginacion}
        />
      </div>
    </section>
  );
}

/** Registrar (producto null) o editar un producto. */
function ProductoDialog({
  producto,
  nombreArea,
  onClose,
  onDone,
}: {
  producto: Producto | null;
  /** Inventario donde se guarda; no se elige: el servidor usa el de la sesión */
  nombreArea: string;
  onClose: () => void;
  onDone: (mensaje: string) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  const [enviando, startTransition] = useTransition();

  // Al desmontarse el elemento sale del DOM y el modal se cierra solo; un
  // close() aquí dispararía onClose (y en modo estricto lo cerraría de más).
  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const guardar = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const datos = new FormData(event.currentTarget);
    startTransition(async () => {
      const r = await guardarProducto({ error: null }, datos);
      if (r.error) setError(r.error);
      else onDone(r.mensaje ?? "Producto guardado");
    });
  };

  const eliminar = () => {
    if (!producto) return;
    const datos = new FormData();
    datos.set("id", String(producto.id));
    startTransition(async () => {
      const r = await eliminarProducto({ error: null }, datos);
      if (r.error) setError(r.error);
      else onDone(r.mensaje ?? "Producto eliminado");
    });
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-labelledby="modal-producto"
      className="m-auto w-full max-w-lg rounded-lg border border-outline-variant/60 bg-surface-container-lowest p-6 text-on-surface shadow-xl backdrop:bg-scrim/40"
    >
      <div className="flex flex-col gap-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 id="modal-producto" className="text-title-lg">
              {producto ? "Editar producto" : "Registrar nuevo producto"}
            </h2>
            {producto ? (
              <span className="font-mono text-mono-sm text-outline">{producto.codigo}</span>
            ) : null}
          </div>
          <button
            type="button"
            aria-label="Cerrar"
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded-control text-on-surface-variant hover:bg-surface-container-low"
          >
            <Icon name="close" />
          </button>
        </div>

        <form onSubmit={guardar} className="flex flex-col gap-4">
          {producto ? <input type="hidden" name="id" value={producto.id} /> : null}
          <label className="flex flex-col gap-1.5 text-label-md">
            Nombre del producto
            <input
              name="nombre"
              type="text"
              required
              autoComplete="off"
              defaultValue={producto?.nombre}
              placeholder="Ej. Mascarilla quirúrgica tricapa"
              className={FIELD}
            />
          </label>
          <div className="grid grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5 text-label-md">
              Categoría
              <Select name="categoria" required defaultValue={producto?.categoria ?? ""}>
                <option value="" disabled>
                  Selecciona una categoría
                </option>
                {CATEGORIAS.map((categoria) => (
                  <option key={categoria}>{categoria}</option>
                ))}
              </Select>
            </label>
            <label className="flex flex-col gap-1.5 text-label-md">
              Zona
              <input value={nombreArea} readOnly disabled className={FIELD} />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5 text-label-md">
              Stock actual
              <input
                name="existencia"
                type="number"
                inputMode="numeric"
                required
                min={0}
                step={1}
                autoFocus={Boolean(producto)}
                defaultValue={producto?.existencia}
                placeholder="50"
                className={`${FIELD} tabular-nums`}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-label-md">
              Stock mínimo
              <input
                name="minimo"
                type="number"
                inputMode="numeric"
                required
                min={0}
                step={1}
                defaultValue={producto?.minimo}
                placeholder="20"
                className={`${FIELD} tabular-nums`}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-label-md">
              <span>
                Stock máximo <span className="text-on-surface-variant">(opcional)</span>
              </span>
              <input
                name="maximo"
                type="number"
                inputMode="numeric"
                min={1}
                step={1}
                defaultValue={producto?.maximo ?? ""}
                placeholder="Avisa si hay de más"
                className={`${FIELD} tabular-nums`}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-label-md">
              Unidad
              <input
                name="unidad"
                type="text"
                required
                autoComplete="off"
                defaultValue={producto?.unidad ?? "pzas"}
                className={FIELD}
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5 text-label-md">
              <span>
                Costo de compra <span className="text-on-surface-variant">(opcional)</span>
              </span>
              <input
                name="costo"
                type="number"
                inputMode="decimal"
                min={0}
                step={0.01}
                defaultValue={producto?.costo ?? ""}
                placeholder="$0.00"
                className={`${FIELD} tabular-nums`}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-label-md">
              <span>
                Precio de venta, sin IVA{" "}
                <span className="text-on-surface-variant">(opcional)</span>
              </span>
              <input
                name="precio"
                type="number"
                inputMode="decimal"
                min={0}
                step={0.01}
                defaultValue={producto?.precio ?? ""}
                placeholder="$0.00"
                className={`${FIELD} tabular-nums`}
              />
            </label>
          </div>

          {error ? (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-control bg-error-container px-3 py-2 text-body-md text-on-error-container"
            >
              <Icon name="warning" className="mt-0.5 text-[18px]" />
              {error}
            </p>
          ) : null}

          {confirmando ? (
            <div className="flex flex-col gap-3 rounded-md bg-error-container/40 p-3.5">
              <p className="text-body-sm text-on-surface">
                ¿Eliminar <strong>{producto?.nombre}</strong> del inventario? No se puede deshacer.
              </p>
              <div className="flex flex-wrap justify-end gap-2.5">
                <Button variant="secondary" onClick={() => setConfirmando(false)} disabled={enviando}>
                  Cancelar
                </Button>
                <Button
                  icon="delete"
                  onClick={eliminar}
                  disabled={enviando}
                  className="bg-error! hover:opacity-90 disabled:opacity-60"
                >
                  {enviando ? "Eliminando…" : "Eliminar"}
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              {producto ? (
                <Button
                  variant="secondary"
                  icon="delete"
                  onClick={() => setConfirmando(true)}
                  disabled={enviando}
                >
                  Eliminar
                </Button>
              ) : (
                <span />
              )}
              <div className="flex items-center gap-3">
                <Button variant="secondary" onClick={onClose} disabled={enviando}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={enviando} className="disabled:opacity-60">
                  {enviando ? "Guardando…" : producto ? "Guardar cambios" : "Guardar producto"}
                </Button>
              </div>
            </div>
          )}
        </form>
      </div>
    </dialog>
  );
}

function Select({ children, ...props }: ComponentProps<"select">) {
  return (
    <div className="relative">
      <select className={`${FIELD} w-full cursor-pointer appearance-none pr-9`} {...props}>
        {children}
      </select>
      <Icon
        name="expand_more"
        className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[18px] text-on-surface-variant"
      />
    </div>
  );
}
