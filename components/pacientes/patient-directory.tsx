"use client";

import { useState } from "react";
import Link from "next/link";
import { StatusBadge } from "@/components/ui/status-badge";
import { TableFooter } from "@/components/ui/table-footer";
import type { Zone } from "@/lib/dashboard-data";
import {
  formatDate,
  PATIENT_STATUS,
  type Patient,
} from "@/lib/patients-data";
import { useSessionZone } from "@/lib/session-store";

const CARD =
  "rounded-lg border border-outline-variant/60 bg-surface-container-lowest shadow-sm";

const CELL = "px-3 py-3.5 first:pl-5 last:pr-5";

/** Filtros por zona + tabla de pacientes + panel del paciente elegido. */
export function PatientDirectory({
  patients,
  zones,
}: {
  patients: Patient[];
  zones: Zone[];
}) {
  const [zoneFilter, setZoneFilter] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState(patients[0]?.id);

  const zoneBySlug = new Map(zones.map((zone) => [zone.slug, zone]));
  // Con sesión de zona solo se ven sus pacientes, sin filtros
  const sessionZone = useSessionZone();
  const scoped = zoneBySlug.has(sessionZone);
  const activeZone = scoped ? sessionZone : zoneFilter;
  const visible = activeZone
    ? patients.filter((patient) => patient.zoneSlug === activeZone)
    : patients;
  // Si el filtro oculta al paciente elegido, se muestra el primero visible
  const selected = visible.find((p) => p.id === selectedId) ?? visible[0];

  const filters = [
    { value: null, label: `Todos (${patients.length})` },
    ...zones.map((zone) => ({ value: zone.slug, label: zone.shortName })),
  ];

  return (
    <>
      <div
        role="group"
        aria-label="Filtrar pacientes por zona"
        className={scoped ? "hidden" : "flex flex-wrap items-center gap-2"}
      >
        {filters.map(({ value, label }) => {
          const active = zoneFilter === value;
          return (
            <button
              key={value ?? "todos"}
              type="button"
              aria-pressed={active}
              onClick={() => setZoneFilter(value)}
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

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className={`${CARD} min-w-0 overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead className="border-b border-outline-variant/60 bg-surface-container-low">
                <tr>
                  {[
                    "Paciente",
                    "Edad",
                    "Zona asignada",
                    "Estado",
                    "Médico a cargo",
                    "Ingreso",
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
                {visible.map((patient) => {
                  const isSelected = patient.id === selected?.id;
                  const status = PATIENT_STATUS[patient.status];
                  return (
                    <tr
                      key={patient.id}
                      onClick={() => setSelectedId(patient.id)}
                      className={`cursor-pointer transition-colors ${
                        isSelected
                          ? "bg-primary-container/25 hover:bg-primary-container/35"
                          : "hover:bg-surface-container-low/60"
                      }`}
                    >
                      <td
                        className={`${CELL} min-w-40 text-body-md font-medium text-on-surface`}
                      >
                        {patient.name}
                      </td>
                      <td
                        className={`${CELL} text-body-md text-on-surface-variant tabular-nums`}
                      >
                        {patient.age}
                      </td>
                      <td className={`${CELL} text-body-md text-on-surface-variant`}>
                        {zoneBySlug.get(patient.zoneSlug)?.shortName ?? "—"}
                      </td>
                      <td className={`${CELL} whitespace-nowrap`}>
                        <StatusBadge compact tone={status.tone}>
                          {status.label}
                        </StatusBadge>
                      </td>
                      <td className={`${CELL} text-body-md text-on-surface-variant`}>
                        {patient.physician}
                      </td>
                      <td
                        className={`${CELL} text-body-sm whitespace-nowrap text-on-surface-variant tabular-nums`}
                      >
                        {formatDate(patient.admittedOn)}
                      </td>
                      <td className={`${CELL} text-right`}>
                        {/* El botón hace la fila accesible por teclado */}
                        <button
                          type="button"
                          aria-pressed={isSelected}
                          aria-label={`Ver detalle de ${patient.name}`}
                          className="text-label-md text-primary hover:underline"
                        >
                          Detalle
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {visible.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-5 py-10 text-center text-body-md text-on-surface-variant"
                    >
                      No hay pacientes en esta zona.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
          <TableFooter
            summary={
              visible.length > 0
                ? `Mostrando 1–${visible.length} de ${visible.length} pacientes`
                : "Mostrando 0 pacientes"
            }
          />
        </div>

        {selected ? (
          <PatientPanel
            patient={selected}
            zone={zoneBySlug.get(selected.zoneSlug)}
          />
        ) : null}
      </div>
    </>
  );
}

function PatientPanel({ patient, zone }: { patient: Patient; zone?: Zone }) {
  const status = PATIENT_STATUS[patient.status];
  const facts = [`${patient.age} años`, patient.sex, patient.bloodType]
    .filter(Boolean)
    .join(" · ");

  return (
    <aside
      aria-label="Detalle del paciente"
      aria-live="polite"
      className={`${CARD} flex flex-col gap-5 p-5`}
    >
      <div className="flex flex-col gap-2 border-b border-outline-variant/40 pb-4">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-mono-sm text-outline">
            {patient.recordNumber ?? "Sin expediente"}
          </span>
          <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
        </div>
        <div>
          <h2 className="text-title-md text-on-surface">{patient.name}</h2>
          <p className="text-body-sm text-on-surface-variant">{facts}</p>
        </div>
      </div>

      {zone ? (
        <div className="flex items-center justify-between gap-3 rounded-md bg-surface-container-low p-3.5">
          <div>
            <span className="block text-label-md text-on-surface-variant">
              Zona actual
            </span>
            <span className="text-label-lg text-on-surface">
              {zone.shortName}
            </span>
          </div>
          <Link
            href={`/zonas/${zone.slug}`}
            className="shrink-0 text-label-md text-primary hover:underline"
          >
            Ver zona
          </Link>
        </div>
      ) : null}

      <div className="flex flex-col gap-3">
        <h3 className="text-label-lg text-on-surface">
          Historial clínico reciente
        </h3>
        {patient.history?.length ? (
          <ol className="flex flex-col gap-3 border-l-2 border-outline-variant pl-3.5">
            {patient.history.map((entry) => (
              <li key={`${entry.date}-${entry.time}`}>
                <p className="text-label-md text-on-surface">{entry.title}</p>
                <p className="text-body-sm text-on-surface-variant tabular-nums">
                  {formatDate(entry.date)} · {entry.time} hrs · {entry.detail}
                </p>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-body-sm text-on-surface-variant">
            Sin historial registrado.
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <h3 className="text-label-lg text-on-surface">Notas médicas</h3>
        {patient.notes ? (
          <p className="rounded-md bg-surface-container-low p-3.5 text-body-sm text-on-surface-variant">
            {patient.notes}
          </p>
        ) : (
          <p className="text-body-sm text-on-surface-variant">
            Sin notas médicas.
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2.5 pt-1">
        <button
          type="button"
          className="flex-1 rounded-control border border-outline-variant px-3 py-2 text-label-md whitespace-nowrap text-primary transition-colors hover:bg-surface-container-low"
        >
          Agregar nota
        </button>
        <button
          type="button"
          className="flex-1 rounded-control bg-primary px-3 py-2 text-label-md whitespace-nowrap text-on-primary transition-colors hover:bg-secondary"
        >
          Cambiar zona
        </button>
      </div>
    </aside>
  );
}
