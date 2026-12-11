"use client";

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type ComponentProps,
  type FormEvent,
} from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { StatusBadge, type BadgeTone } from "@/components/ui/status-badge";
import { TableFooter } from "@/components/ui/table-footer";
import type { Zone } from "@/lib/dashboard-data";
import { decodeCsv, normalize, parseInventoryCsv } from "@/lib/inventory-csv";
import { saveInventoryItems, useInventory } from "@/lib/inventory-store";
import { useSessionZone } from "@/lib/session-store";
import {
  INVENTORY_CATEGORIES,
  stockStatus,
  type InventoryCategory,
  type InventoryItem,
  type StockStatus,
} from "@/lib/inventory-data";

const STATUS: Record<
  StockStatus,
  { label: string; tone: BadgeTone; stockClassName: string }
> = {
  ok: { label: "OK", tone: "success", stockClassName: "text-on-surface" },
  bajo: {
    label: "Bajo",
    tone: "warning",
    stockClassName: "font-semibold text-warning",
  },
  critico: {
    label: "Crítico",
    tone: "error",
    stockClassName: "font-semibold text-error",
  },
};

/** "alertas" = todo lo que está por debajo del mínimo (bajo + crítico). */
type StatusFilter = StockStatus | "todos" | "alertas";

const STATUS_CHIPS: { value: StatusFilter; label: string }[] = [
  { value: "todos", label: "Todos" },
  { value: "ok", label: "OK" },
  { value: "bajo", label: "Bajo" },
  { value: "critico", label: "Crítico" },
];

const money = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
});

const CARD =
  "rounded-lg border border-outline-variant/60 bg-surface-container-lowest shadow-sm";
const CELL = "px-5 py-3.5";
const FIELD =
  "rounded-control border border-outline-variant bg-surface-container-lowest px-3 py-2 text-body-md text-on-surface outline-none placeholder:text-outline focus:border-primary";

export function InventoryView({
  initialItems,
  zones,
}: {
  initialItems: InventoryItem[];
  zones: Zone[];
}) {
  // Aún no hay backend: el inventario se guarda en este navegador
  const items = useInventory(initialItems);
  const [zoneFilter, setZoneFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("todos");
  const [toast, setToast] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  const zoneName = new Map(zones.map((zone) => [zone.slug, zone.shortName]));
  // Con sesión de zona solo se ve (y se da de alta) su propio inventario
  const sessionZone = useSessionZone();
  const scope = zones.find((zone) => zone.slug === sessionZone);
  const scoped = scope
    ? items.filter((item) => item.zoneSlug === scope.slug)
    : items;
  const alertCount = scoped.filter((item) => stockStatus(item) !== "ok").length;

  const visible = scoped.filter((item) => {
    const status = stockStatus(item);
    if (zoneFilter && item.zoneSlug !== zoneFilter) return false;
    if (categoryFilter && item.category !== categoryFilter) return false;
    if (statusFilter === "alertas") return status !== "ok";
    return statusFilter === "todos" || status === statusFilter;
  });

  const addProduct = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const name = String(data.get("name")).trim();
    saveInventoryItems([
      {
        code: `NVO-${String(items.length + 1).padStart(4, "0")}`,
        name,
        category: data.get("category") as InventoryCategory,
        stock: Number(data.get("stock")),
        minimum: Number(data.get("minimum")),
        unit: "pzas",
        zoneSlug: scope?.slug ?? null,
      },
    ]);
    form.reset();
    dialogRef.current?.close();
    setToast(`Producto registrado: ${name}`);
  };

  const importCsv = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    const result = parseInventoryCsv(
      decodeCsv(await file.arrayBuffer()),
      zones,
    );
    input.value = ""; // permite volver a elegir el mismo archivo
    if (result.error) return setToast(result.error);
    if (result.items.length === 0) {
      return setToast("El CSV no trae productos válidos.");
    }

    // Mismo código (o mismo nombre, si el CSV no trae código) = se
    // actualiza; lo demás se agrega con un código nuevo
    const codes = new Set(items.map((item) => item.code));
    const codeByName = new Map(
      items.map((item) => [normalize(item.name), item.code]),
    );
    let next = items.length;
    saveInventoryItems(
      result.items.map((item) => {
        let code = item.code || codeByName.get(normalize(item.name)) || "";
        while (!code) {
          const candidate = `IMP-${String(++next).padStart(4, "0")}`;
          if (!codes.has(candidate)) code = candidate;
        }
        codes.add(code);
        codeByName.set(normalize(item.name), code);
        return {
          ...item,
          code,
          zoneSlug: item.zoneSlug ?? scope?.slug ?? null,
        };
      }),
    );
    const count = result.items.length;
    const notes = [
      `${count} ${count === 1 ? "producto importado" : "productos importados"}`,
    ];
    if (result.skipped > 0) {
      notes.push(
        `${result.skipped} ${result.skipped === 1 ? "fila omitida" : "filas omitidas"} (sin nombre o categoría válida)`,
      );
    }
    if (result.guessed > 0) {
      notes.push("categorías deducidas del nombre: revísalas");
    }
    setToast(notes.join(" · "));
  };

  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: "Inicio", href: "/" }, { label: "Inventario" }]}
        title={scope ? `Inventario de ${scope.name}` : "Inventario de insumos"}
        actions={
          <>
            <Button
              variant="secondary"
              icon="warning"
              aria-pressed={statusFilter === "alertas"}
              onClick={() =>
                setStatusFilter((current) =>
                  current === "alertas" ? "todos" : "alertas",
                )
              }
              className={
                statusFilter === "alertas"
                  ? "border-primary! bg-primary-container!"
                  : ""
              }
            >
              Alertas ({alertCount})
            </Button>
            <Button
              variant="secondary"
              icon="upload"
              onClick={() => fileRef.current?.click()}
            >
              Importar CSV
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
              onChange={importCsv}
              className="hidden"
              aria-label="Archivo CSV de inventario"
            />
            <Button icon="add" onClick={() => dialogRef.current?.showModal()}>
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
          {scope ? null : (
            <Select
              aria-label="Filtrar por zona"
              value={zoneFilter}
              onChange={(event) => setZoneFilter(event.target.value)}
            >
              <option value="">Todas las zonas</option>
              {zones.map((zone) => (
                <option key={zone.slug} value={zone.slug}>
                  {zone.shortName}
                </option>
              ))}
            </Select>
          )}
          <Select
            aria-label="Filtrar por categoría"
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
          >
            <option value="">Todas las categorías</option>
            {INVENTORY_CATEGORIES.map((category) => (
              <option key={category}>{category}</option>
            ))}
          </Select>
        </div>

        <div
          role="group"
          aria-label="Filtrar por estado"
          className="flex flex-wrap items-center gap-2"
        >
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
                <th
                  scope="col"
                  className={`${CELL} text-right text-label-md text-on-surface-variant`}
                >
                  Acciones
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/40">
              {visible.map((item) => {
                const status = stockStatus(item);
                return (
                  <tr
                    key={item.code}
                    className="transition-colors hover:bg-surface-container-low/60"
                  >
                    <td className={CELL}>
                      <p className="text-body-md font-medium text-on-surface">
                        {item.name}
                      </p>
                      <span className="font-mono text-mono-sm text-outline">
                        {item.code}
                      </span>
                    </td>
                    <td
                      className={`${CELL} text-body-md text-on-surface-variant`}
                    >
                      {item.category}
                    </td>
                    <td
                      className={`${CELL} text-body-md whitespace-nowrap tabular-nums ${STATUS[status].stockClassName}`}
                    >
                      {item.stock} {item.unit}
                    </td>
                    <td
                      className={`${CELL} text-body-md whitespace-nowrap text-on-surface-variant tabular-nums`}
                    >
                      {item.minimum} {item.unit}
                    </td>
                    <td
                      className={`${CELL} text-body-md whitespace-nowrap text-on-surface-variant tabular-nums`}
                    >
                      {item.cost === undefined ? "—" : money.format(item.cost)}
                    </td>
                    <td
                      className={`${CELL} text-body-md whitespace-nowrap text-on-surface tabular-nums`}
                    >
                      {item.price === undefined
                        ? "—"
                        : money.format(item.price)}
                    </td>
                    <td
                      className={`${CELL} text-body-md text-on-surface-variant`}
                    >
                      {item.zoneSlug
                        ? (zoneName.get(item.zoneSlug) ?? "—")
                        : "Sin asignar"}
                    </td>
                    <td className={`${CELL} whitespace-nowrap`}>
                      <StatusBadge compact tone={STATUS[status].tone}>
                        {STATUS[status].label}
                      </StatusBadge>
                    </td>
                    <td className={`${CELL} text-right whitespace-nowrap`}>
                      {status !== "ok" ? (
                        <button
                          type="button"
                          aria-label={`Reabastecer ${item.name}`}
                          className="mr-3 text-label-md text-primary hover:underline"
                        >
                          Reabastecer
                        </button>
                      ) : null}
                      <button
                        type="button"
                        aria-label={`Editar ${item.name}`}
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
                  <td
                    colSpan={9}
                    className="px-5 py-10 text-center text-body-md text-on-surface-variant"
                  >
                    {scoped.length === 0
                      ? scope
                        ? "Esta zona todavía no tiene productos asignados."
                        : "El inventario está vacío. Importa un CSV o registra un producto."
                      : "Ningún producto coincide con los filtros."}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <TableFooter
          summary={
            visible.length > 0
              ? `Mostrando 1–${visible.length} de ${scoped.length} productos`
              : `Mostrando 0 de ${scoped.length} productos`
          }
        />
      </div>

      <dialog
        ref={dialogRef}
        aria-labelledby="modal-nuevo-producto"
        className="m-auto w-full max-w-lg rounded-lg border border-outline-variant/60 bg-surface-container-lowest p-6 text-on-surface shadow-xl backdrop:bg-scrim/40"
      >
        <div className="flex flex-col gap-5">
          <div className="flex items-center justify-between">
            <h2 id="modal-nuevo-producto" className="text-title-lg">
              Registrar nuevo producto
            </h2>
            <button
              type="button"
              aria-label="Cerrar"
              onClick={() => dialogRef.current?.close()}
              className="inline-flex h-8 w-8 items-center justify-center rounded-control text-on-surface-variant hover:bg-surface-container-low"
            >
              <Icon name="close" />
            </button>
          </div>
          <form onSubmit={addProduct} className="flex flex-col gap-4">
            <label className="flex flex-col gap-1.5 text-label-md">
              Nombre del producto
              <input
                name="name"
                type="text"
                required
                placeholder="Ej. Mascarilla quirúrgica tricapa"
                className={FIELD}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-label-md">
              Categoría
              <Select name="category" required defaultValue="">
                <option value="" disabled>
                  Selecciona una categoría
                </option>
                {INVENTORY_CATEGORIES.map((category) => (
                  <option key={category}>{category}</option>
                ))}
              </Select>
            </label>
            <div className="grid grid-cols-2 gap-4">
              <label className="flex flex-col gap-1.5 text-label-md">
                Stock inicial
                <input
                  name="stock"
                  type="number"
                  required
                  min={0}
                  placeholder="50"
                  className={FIELD}
                />
              </label>
              <label className="flex flex-col gap-1.5 text-label-md">
                Stock mínimo
                <input
                  name="minimum"
                  type="number"
                  required
                  min={0}
                  placeholder="20"
                  className={FIELD}
                />
              </label>
            </div>
            <div className="flex items-center justify-end gap-3 pt-2">
              <Button
                variant="secondary"
                onClick={() => dialogRef.current?.close()}
              >
                Cancelar
              </Button>
              <Button type="submit">Guardar producto</Button>
            </div>
          </form>
        </div>
      </dialog>

      <div role="status" className="fixed right-6 bottom-6 z-30">
        {toast ? (
          <div className="flex items-center gap-3 rounded-md bg-inverse-surface px-4 py-3 text-inverse-on-surface shadow-lg">
            <Icon
              name="check_circle"
              className="text-[20px] text-inverse-primary"
            />
            <span className="text-body-md">{toast}</span>
          </div>
        ) : null}
      </div>
    </>
  );
}

function Select({ children, ...props }: ComponentProps<"select">) {
  return (
    <div className="relative">
      <select
        className={`${FIELD} w-full cursor-pointer appearance-none pr-9`}
        {...props}
      >
        {children}
      </select>
      <Icon
        name="expand_more"
        className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[18px] text-on-surface-variant"
      />
    </div>
  );
}
