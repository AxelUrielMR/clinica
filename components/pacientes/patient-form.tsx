"use client";

import { startTransition, useActionState } from "react";
import { guardarPaciente, type EstadoAccion } from "@/app/(panel)/pacientes/actions";
import { Button, ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { CAMPO } from "@/components/vales/vale-form";
import {
  ESTADO_PACIENTE,
  SEXOS,
  TIPOS_SANGRE,
  type EstadoPaciente,
  type Paciente,
} from "@/lib/pacientes-formato";
import type { Zona } from "@/lib/zonas";

const CARD =
  "rounded-lg border border-outline-variant/60 bg-surface-container-lowest shadow-sm";

const INICIAL: EstadoAccion = { error: null };

/** Registrar (sin `paciente`) o editar un paciente. */
export function PatientForm({
  paciente,
  zonas,
  zonaFija,
  zonaInicial,
  hoy,
  hora,
}: {
  paciente?: Paciente;
  /** Cuenta de zona: solo su zona. Dirección: todas. */
  zonas: Zona[];
  /** La cuenta es de una zona: la zona se muestra pero no se elige. */
  zonaFija: boolean;
  /** Zona elegida de inicio en un registro nuevo (Dirección) */
  zonaInicial?: string;
  /** YYYY-MM-DD, para la fecha de ingreso de un registro nuevo */
  hoy: string;
  /** HH:MM, para la hora de ingreso de un registro nuevo */
  hora: string;
}) {
  const [estado, accion, enviando] = useActionState(guardarPaciente, INICIAL);
  const zonaActual =
    paciente?.zona_slug ?? (zonaFija ? (zonas[0]?.slug ?? "") : (zonaInicial ?? ""));
  const nombreZona = zonas.find((z) => z.slug === zonaActual)?.nombre ?? "Sin zona";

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
      {paciente ? <input type="hidden" name="id" value={paciente.id} /> : null}

      <section className={`${CARD} flex flex-col gap-5 p-6`}>
        <h2 className="text-title-lg text-on-surface">Datos del paciente</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="sm:col-span-2">
            <Campo etiqueta="Nombre completo">
              <input
                name="nombre"
                required
                autoComplete="off"
                autoFocus={!paciente}
                defaultValue={paciente?.nombre}
                className={CAMPO}
              />
            </Campo>
          </div>
          <Campo etiqueta="Edad">
            <input
              name="edad"
              type="number"
              inputMode="numeric"
              min={0}
              max={130}
              step={1}
              required
              defaultValue={paciente?.edad}
              className={`${CAMPO} tabular-nums`}
            />
          </Campo>
          <Campo etiqueta="Sexo" opcional>
            <select name="sexo" defaultValue={paciente?.sexo ?? ""} className={CAMPO}>
              <option value="">Sin capturar</option>
              {SEXOS.map((sexo) => (
                <option key={sexo} value={sexo}>
                  {sexo}
                </option>
              ))}
            </select>
          </Campo>
          <Campo etiqueta="Tipo de sangre" opcional>
            <select
              name="tipo_sangre"
              defaultValue={paciente?.tipo_sangre ?? ""}
              className={CAMPO}
            >
              <option value="">Sin capturar</option>
              {TIPOS_SANGRE.map((tipo) => (
                <option key={tipo} value={tipo}>
                  {tipo}
                </option>
              ))}
            </select>
          </Campo>
          <Campo etiqueta="Número de expediente" opcional>
            <input
              name="expediente"
              autoComplete="off"
              defaultValue={paciente?.expediente}
              className={`${CAMPO} font-mono`}
            />
          </Campo>
        </div>
      </section>

      <section className={`${CARD} flex flex-col gap-5 p-6`}>
        <h2 className="text-title-lg text-on-surface">Atención</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Campo etiqueta="Zona asignada">
            {zonaFija ? (
              // La cuenta de zona no la elige: el servidor usa la de la sesión
              <input value={nombreZona} readOnly disabled className={CAMPO} />
            ) : (
              <select name="zona" required defaultValue={zonaActual} className={CAMPO}>
                <option value="" disabled>
                  Elige una zona
                </option>
                {zonas.map((zona) => (
                  <option key={zona.slug} value={zona.slug}>
                    {zona.nombre}
                  </option>
                ))}
              </select>
            )}
          </Campo>
          <Campo etiqueta="Estado">
            <select
              name="estado"
              required
              defaultValue={paciente?.estado ?? "en-espera"}
              className={CAMPO}
            >
              {(Object.keys(ESTADO_PACIENTE) as EstadoPaciente[])
                // El alta se da desde el expediente, donde se cobra la estancia
                .filter((valor) => valor !== "alta" || !paciente || paciente.estado === "alta")
                .map((valor) => (
                  <option key={valor} value={valor}>
                    {ESTADO_PACIENTE[valor].label}
                  </option>
                ))}
            </select>
          </Campo>
          <Campo etiqueta="Fecha de ingreso">
            <input
              name="ingreso"
              type="date"
              required
              defaultValue={paciente?.ingreso ?? hoy}
              className={CAMPO}
            />
          </Campo>
          <Campo etiqueta="Hora de ingreso">
            <input
              name="hora_ingreso"
              type="time"
              required
              defaultValue={paciente?.hora_ingreso.slice(0, 5) ?? hora}
              className={CAMPO}
            />
          </Campo>
          <div className="sm:col-span-2 lg:col-span-3">
            <Campo etiqueta="Médico a cargo" opcional>
              <input
                name="medico"
                autoComplete="off"
                defaultValue={paciente?.medico}
                className={CAMPO}
              />
            </Campo>
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <Campo etiqueta="Notas médicas" opcional>
              <textarea
                name="notas"
                rows={4}
                defaultValue={paciente?.notas}
                className={`${CAMPO} resize-y`}
              />
            </Campo>
          </div>
        </div>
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

      <div className="flex flex-wrap justify-end gap-3">
        <ButtonLink
          variant="secondary"
          href={paciente ? `/pacientes?paciente=${paciente.id}` : "/pacientes"}
        >
          Cancelar
        </ButtonLink>
        <Button
          type="submit"
          icon={paciente ? "save" : "person_add"}
          disabled={enviando}
          className="disabled:opacity-60"
        >
          {enviando ? "Guardando…" : paciente ? "Guardar cambios" : "Registrar paciente"}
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
