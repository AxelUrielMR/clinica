"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { eliminarPaciente, type EstadoAccion } from "@/app/(panel)/pacientes/actions";
import { Button, ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { StatusBadge } from "@/components/ui/status-badge";
import { TableFooter, resumenPagina, usePaginacion } from "@/components/ui/table-footer";
import {
  ESTADO_PACIENTE,
  formatoFechaCorta,
  type Paciente,
} from "@/lib/pacientes-formato";
import { coincide } from "@/lib/texto";
import type { Zona } from "@/lib/zonas";

const CARD =
  "rounded-lg border border-outline-variant/60 bg-surface-container-lowest shadow-sm";

/** Filtro de una cuenta de zona: los que ya pasaron a otra. */
const TRASLADADOS = "/trasladados";

const CELL = "px-3 py-3.5 first:pl-5 last:pr-5";

/** Filtros por zona + tabla de pacientes + panel del paciente elegido. */
export function PatientDirectory({
  pacientes,
  zonas,
  zonaPropia,
  seleccionadoInicial,
}: {
  pacientes: Paciente[];
  zonas: Zona[];
  /**
   * Zona de la cuenta: RLS ya trae solo los que tiene o tuvo, y se filtran
   * por eso. null = Dirección, que filtra por zona.
   */
  zonaPropia: string | null;
  seleccionadoInicial?: number;
}) {
  const [filtro, setFiltro] = useState<string | null>(null);
  const [seleccionadoId, setSeleccionadoId] = useState(seleccionadoInicial);

  const zonaPorSlug = new Map(zonas.map((zona) => [zona.slug, zona]));
  // Lo que se escribe en el buscador del topbar
  const busqueda = useSearchParams().get("q") ?? "";
  const trasladado = (p: Paciente) => zonaPropia !== null && p.zona_slug !== zonaPropia;
  const pasaFiltro = (p: Paciente) =>
    !filtro || (filtro === TRASLADADOS ? trasladado(p) : p.zona_slug === filtro);
  const filtrados = pacientes.filter(
    (p) =>
      pasaFiltro(p) &&
      coincide(`${p.nombre} ${p.expediente} ${p.medico}`, busqueda),
  );
  const [visibles, paginacion] = usePaginacion(filtrados, `${filtro}|${busqueda}`);
  // Si el filtro oculta al paciente elegido, se muestra el primero visible
  const seleccionado = filtrados.find((p) => p.id === seleccionadoId) ?? visibles[0];

  const filtros = [
    { value: null, label: `Todos (${pacientes.length})` },
    ...(zonaPropia
      ? [
          {
            value: zonaPropia,
            label: `De esta zona (${pacientes.filter((p) => !trasladado(p)).length})`,
          },
          { value: TRASLADADOS, label: `Trasladados (${pacientes.filter(trasladado).length})` },
        ]
      : zonas.map((zona) => ({ value: zona.slug, label: zona.nombre_corto }))),
  ];

  return (
    <>
      <div
        role="group"
        aria-label="Filtrar pacientes por zona"
        className="flex flex-wrap items-center gap-2"
      >
        {filtros.map(({ value, label }) => {
          const activo = filtro === value;
          return (
            <button
              key={value ?? "todos"}
              type="button"
              aria-pressed={activo}
              onClick={() => setFiltro(value)}
              className={`inline-flex items-center rounded-full border px-3.5 py-1.5 text-label-md transition-colors ${
                activo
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
                  {["Paciente", "Edad", "Zona actual", "Estado", "Médico a cargo", "Ingreso"].map(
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
                  <th
                    scope="col"
                    className={`${CELL} text-right text-label-md text-on-surface-variant`}
                  >
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/40">
                {visibles.map((paciente) => {
                  const elegido = paciente.id === seleccionado?.id;
                  const estado = ESTADO_PACIENTE[paciente.estado];
                  return (
                    <tr
                      key={paciente.id}
                      onClick={() => setSeleccionadoId(paciente.id)}
                      className={`cursor-pointer transition-colors ${
                        elegido
                          ? "bg-primary-container/25 hover:bg-primary-container/35"
                          : "hover:bg-surface-container-low/60"
                      }`}
                    >
                      <td className={`${CELL} min-w-40 text-body-md font-medium text-on-surface`}>
                        {paciente.nombre}
                      </td>
                      <td className={`${CELL} text-body-md text-on-surface-variant tabular-nums`}>
                        {paciente.edad}
                      </td>
                      <td className={`${CELL} text-body-md text-on-surface-variant`}>
                        {zonaPorSlug.get(paciente.zona_slug)?.nombre_corto ?? "—"}
                      </td>
                      <td className={`${CELL} whitespace-nowrap`}>
                        <StatusBadge compact tone={estado.tone}>
                          {estado.label}
                        </StatusBadge>
                      </td>
                      <td className={`${CELL} text-body-md text-on-surface-variant`}>
                        {paciente.medico || "—"}
                      </td>
                      <td
                        className={`${CELL} text-body-sm whitespace-nowrap text-on-surface-variant tabular-nums`}
                      >
                        {formatoFechaCorta(paciente.ingreso)}
                      </td>
                      <td className={`${CELL} text-right`}>
                        {/* El botón hace la fila accesible por teclado */}
                        <button
                          type="button"
                          aria-pressed={elegido}
                          aria-label={`Ver detalle de ${paciente.nombre}`}
                          className="text-label-md text-primary hover:underline"
                        >
                          Detalle
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {visibles.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-5 py-10 text-center text-body-md text-on-surface-variant"
                    >
                      {pacientes.length === 0
                        ? "Todavía no hay pacientes registrados."
                        : busqueda.trim()
                          ? "Ningún paciente coincide con la búsqueda."
                          : filtro === TRASLADADOS
                            ? "No hay pacientes trasladados a otra zona."
                            : "No hay pacientes en esta zona."}
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
          <TableFooter
            summary={resumenPagina(paginacion, ["paciente", "pacientes"], pacientes.length)}
            paginacion={paginacion}
          />
        </div>

        {seleccionado ? (
          <PanelPaciente
            // Reinicia la confirmación de borrado al cambiar de paciente
            key={seleccionado.id}
            paciente={seleccionado}
            zona={zonaPorSlug.get(seleccionado.zona_slug)}
            mostrarEnlaceZona={zonaPropia === null}
            trasladado={trasladado(seleccionado)}
          />
        ) : null}
      </div>
    </>
  );
}

const INICIAL: EstadoAccion = { error: null };

function PanelPaciente({
  paciente,
  zona,
  mostrarEnlaceZona,
  trasladado,
}: {
  paciente: Paciente;
  zona?: Zona;
  mostrarEnlaceZona: boolean;
  /** Ya está en otra zona: aquí solo se consulta su registro */
  trasladado: boolean;
}) {
  const [estadoBorrado, borrar, borrando] = useActionState(eliminarPaciente, INICIAL);
  const [confirmando, setConfirmando] = useState(false);
  const estado = ESTADO_PACIENTE[paciente.estado];
  const datos = [`${paciente.edad} años`, paciente.sexo, paciente.tipo_sangre]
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
            {paciente.expediente || "Sin expediente"}
          </span>
          <StatusBadge tone={estado.tone}>{estado.label}</StatusBadge>
        </div>
        <div>
          <h2 className="text-title-md text-on-surface">{paciente.nombre}</h2>
          <p className="text-body-sm text-on-surface-variant">{datos}</p>
        </div>
      </div>

      {zona ? (
        <div className="flex items-center justify-between gap-3 rounded-md bg-surface-container-low p-3.5">
          <div>
            <span className="block text-label-md text-on-surface-variant">Zona actual</span>
            <span className="text-label-lg text-on-surface">{zona.nombre_corto}</span>
          </div>
          {mostrarEnlaceZona ? (
            <Link
              href={`/zonas/${zona.slug}`}
              className="shrink-0 text-label-md text-primary hover:underline"
            >
              Ver zona
            </Link>
          ) : null}
        </div>
      ) : null}

      <dl className="grid grid-cols-2 gap-3 text-body-sm">
        <div>
          <dt className="text-label-md text-on-surface-variant">Médico a cargo</dt>
          <dd className="text-on-surface">{paciente.medico || "—"}</dd>
        </div>
        <div>
          <dt className="text-label-md text-on-surface-variant">Ingreso</dt>
          <dd className="text-on-surface tabular-nums">{formatoFechaCorta(paciente.ingreso)}</dd>
        </div>
      </dl>

      <div className="flex flex-col gap-2">
        <h3 className="text-label-lg text-on-surface">Notas médicas</h3>
        {paciente.notas ? (
          <p className="rounded-md bg-surface-container-low p-3.5 text-body-sm whitespace-pre-line text-on-surface-variant">
            {paciente.notas}
          </p>
        ) : (
          <p className="text-body-sm text-on-surface-variant">Sin notas médicas.</p>
        )}
      </div>

      {estadoBorrado.error ? (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-control bg-error-container px-3 py-2 text-body-sm text-on-error-container"
        >
          <Icon name="warning" className="mt-0.5 text-[16px]" />
          {estadoBorrado.error}
        </p>
      ) : null}

      {confirmando ? (
        <form action={borrar} className="flex flex-col gap-3 rounded-md bg-error-container/40 p-3.5">
          <input type="hidden" name="id" value={paciente.id} />
          <p className="text-body-sm text-on-surface">
            ¿Eliminar a <strong>{paciente.nombre}</strong>? No se puede deshacer.
          </p>
          <div className="flex flex-wrap justify-end gap-2.5">
            <Button
              variant="secondary"
              onClick={() => setConfirmando(false)}
              disabled={borrando}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              icon="delete"
              disabled={borrando}
              className="bg-error! hover:opacity-90 disabled:opacity-60"
            >
              {borrando ? "Eliminando…" : "Eliminar"}
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          {trasladado ? (
            <p className="text-body-sm text-on-surface-variant">
              Ya no está en esta zona. Su expediente y lo que se gastó aquí quedan para consulta.
            </p>
          ) : (
            <>
              <Button
                variant="secondary"
                icon="delete"
                onClick={() => setConfirmando(true)}
                className="flex-1"
              >
                Eliminar
              </Button>
              <ButtonLink
                href={`/pacientes/${paciente.id}/editar`}
                variant="secondary"
                icon="edit"
                className="flex-1"
              >
                Editar
              </ButtonLink>
            </>
          )}
          <ButtonLink href={`/pacientes/${paciente.id}`} icon="folder_open" className="w-full">
            {trasladado ? "Expediente y consumo" : "Expediente y cuenta"}
          </ButtonLink>
        </div>
      )}
    </aside>
  );
}
