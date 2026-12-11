"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import {
  COST_UNITS,
  type CostUnit,
  type ZoneCost,
} from "@/lib/zone-costs-data";

const money = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
});

const UNIT = new Map(COST_UNITS.map((unit) => [unit.value, unit]));

const CARD =
  "rounded-lg border border-outline-variant/60 bg-surface-container-lowest shadow-sm";
const CELL = "px-5 py-3.5";
const FIELD =
  "rounded-control border border-outline-variant bg-surface-container-lowest px-3 py-2 text-body-md text-on-surface outline-none placeholder:text-outline focus:border-primary";

/** Tarifas de uso de la zona, con alta, edición y baja. */
export function ZoneCosts({
  zoneName,
  initialCosts,
}: {
  zoneName: string;
  initialCosts: ZoneCost[];
}) {
  // Los cambios viven solo en pantalla: aún no hay backend
  const [costs, setCosts] = useState(initialCosts);
  const [editing, setEditing] = useState<ZoneCost | null>(null);
  // Cambia en cada apertura para que el formulario arranque limpio
  const [formKey, setFormKey] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  const open = (cost: ZoneCost | null) => {
    setEditing(cost);
    setFormKey((key) => key + 1);
    dialogRef.current?.showModal();
  };

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name")).trim();
    if (!name) return;
    const fields = {
      name,
      unit: data.get("unit") as CostUnit,
      price: Number(data.get("price")),
    };
    if (editing) {
      setCosts((current) =>
        current.map((cost) =>
          cost.id === editing.id ? { ...cost, ...fields } : cost,
        ),
      );
      setToast(`Costo actualizado: ${name}`);
    } else {
      setCosts((current) => [
        ...current,
        { id: `nuevo-${Date.now()}`, ...fields },
      ]);
      setToast(`Costo agregado: ${name}`);
    }
    dialogRef.current?.close();
  };

  const remove = (cost: ZoneCost) => {
    setCosts((current) => current.filter((c) => c.id !== cost.id));
    setToast(`Costo eliminado: ${cost.name}`);
  };

  return (
    <section aria-labelledby="costos-zona" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="costos-zona" className="text-title-lg text-on-surface">
            Costos de la zona
          </h2>
          <p className="text-body-sm text-on-surface-variant">
            Lo que se carga a la cuenta del paciente por usar esta zona y su
            equipo.
          </p>
        </div>
        <Button variant="secondary" icon="add" onClick={() => open(null)}>
          Agregar costo
        </Button>
      </div>

      {costs.length > 0 ? (
        <div className={`${CARD} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left whitespace-nowrap">
              <thead className="border-b border-outline-variant/60 bg-surface-container-low">
                <tr>
                  <th scope="col" className={`${CELL} text-label-md text-on-surface-variant`}>
                    Concepto
                  </th>
                  <th scope="col" className={`${CELL} text-label-md text-on-surface-variant`}>
                    Se cobra
                  </th>
                  <th scope="col" className={`${CELL} text-right text-label-md text-on-surface-variant`}>
                    Precio
                  </th>
                  <th scope="col" className={`${CELL} text-right text-label-md text-on-surface-variant`}>
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/40">
                {costs.map((cost) => (
                  <tr
                    key={cost.id}
                    className="transition-colors hover:bg-surface-container-low/60"
                  >
                    <td className={`${CELL} text-body-md font-medium text-on-surface`}>
                      {cost.name}
                    </td>
                    <td className={`${CELL} text-body-md text-on-surface-variant`}>
                      {UNIT.get(cost.unit)?.label}
                    </td>
                    <td className={`${CELL} text-right text-body-md text-on-surface tabular-nums`}>
                      {money.format(cost.price)}{" "}
                      <span className="text-body-sm text-on-surface-variant">
                        {UNIT.get(cost.unit)?.suffix}
                      </span>
                    </td>
                    <td className={`${CELL} text-right`}>
                      <button
                        type="button"
                        onClick={() => open(cost)}
                        aria-label={`Editar ${cost.name}`}
                        className="mr-3 text-label-md text-primary hover:underline"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => remove(cost)}
                        aria-label={`Eliminar ${cost.name}`}
                        className="text-label-md text-on-surface-variant hover:text-error"
                      >
                        Eliminar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <p className={`${CARD} p-6 text-body-md text-on-surface-variant`}>
          Esta zona todavía no tiene costos. Usa “Agregar costo” para registrar
          el primero.
        </p>
      )}

      <dialog
        ref={dialogRef}
        aria-labelledby="modal-costo"
        className="m-auto w-full max-w-lg rounded-lg border border-outline-variant/60 bg-surface-container-lowest p-6 text-on-surface shadow-xl backdrop:bg-scrim/40"
      >
        <div className="flex flex-col gap-5">
          <div className="flex items-center justify-between gap-3">
            <h2 id="modal-costo" className="text-title-lg">
              {editing ? "Editar costo" : `Agregar costo a ${zoneName}`}
            </h2>
            <button
              type="button"
              aria-label="Cerrar"
              onClick={() => dialogRef.current?.close()}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-control text-on-surface-variant hover:bg-surface-container-low"
            >
              <Icon name="close" />
            </button>
          </div>
          <form key={formKey} onSubmit={save} className="flex flex-col gap-4">
            <label className="flex flex-col gap-1.5 text-label-md">
              Concepto
              <input
                name="name"
                type="text"
                required
                defaultValue={editing?.name}
                placeholder="Ej. Uso de máquina de anestesia"
                className={FIELD}
              />
            </label>
            <div className="grid grid-cols-2 gap-4">
              <label className="flex flex-col gap-1.5 text-label-md">
                Se cobra
                <div className="relative">
                  <select
                    name="unit"
                    required
                    defaultValue={editing?.unit ?? "hora"}
                    className={`${FIELD} w-full cursor-pointer appearance-none pr-9`}
                  >
                    {COST_UNITS.map((unit) => (
                      <option key={unit.value} value={unit.value}>
                        {unit.label}
                      </option>
                    ))}
                  </select>
                  <Icon
                    name="expand_more"
                    className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[18px] text-on-surface-variant"
                  />
                </div>
              </label>
              <label className="flex flex-col gap-1.5 text-label-md">
                Precio (MXN)
                <input
                  name="price"
                  type="number"
                  required
                  min={0}
                  step="0.01"
                  defaultValue={editing?.price}
                  placeholder="0.00"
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
              <Button type="submit">
                {editing ? "Guardar cambios" : "Agregar costo"}
              </Button>
            </div>
          </form>
        </div>
      </dialog>

      <div role="status" className="fixed right-6 bottom-6 z-30">
        {toast ? (
          <div className="flex items-center gap-3 rounded-md bg-inverse-surface px-4 py-3 text-inverse-on-surface shadow-lg">
            <Icon name="check_circle" className="text-[20px] text-inverse-primary" />
            <span className="text-body-md">{toast}</span>
          </div>
        ) : null}
      </div>
    </section>
  );
}
