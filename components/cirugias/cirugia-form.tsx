"use client";

import { startTransition, useActionState, useState } from "react";
import { guardarCirugia, type EstadoAccion } from "@/app/(panel)/cirugias/actions";
import { Button } from "@/components/ui/button";
import { CAMPO, CARD } from "@/components/ui/estilos";
import { Icon } from "@/components/ui/icon";
import { Campo, ErrorFormulario } from "@/components/ui/modal";
import type { Cirugia, PersonalCirugia } from "@/lib/cuentas-formato";

const INICIAL: EstadoAccion = { error: null };

const ROLES = [
  "Cirujano",
  "Cirujano ayudante",
  "Anestesiólogo",
  "Enfermera instrumentista",
  "Enfermera circulante",
  "Pediatra",
];

type Renglon = PersonalCirugia & { key: number };

/** Programar (sin `cirugia`) o editar una cirugía. */
export function CirugiaForm({
  cirugia,
  pacientes,
  pacienteInicial,
  hoy,
}: {
  cirugia?: Cirugia;
  /** Pacientes que se pueden operar (sin alta), para una cirugía nueva */
  pacientes: { id: number; nombre: string; edad: number; expediente: string }[];
  pacienteInicial?: number;
  /** YYYY-MM-DD */
  hoy: string;
}) {
  const [estado, accion, enviando] = useActionState(guardarCirugia, INICIAL);
  const [personal, setPersonal] = useState<Renglon[]>(
    cirugia?.personal.length
      ? cirugia.personal.map((p, i) => ({ ...p, key: i }))
      : [
          { nombre: "", rol: "Cirujano", key: 0 },
          { nombre: "", rol: "Anestesiólogo", key: 1 },
          { nombre: "", rol: "Enfermera instrumentista", key: 2 },
        ],
  );
  const [siguiente, setSiguiente] = useState(personal.length);

  const cambiar = (key: number, campo: "nombre" | "rol", valor: string) =>
    setPersonal((lista) => lista.map((p) => (p.key === key ? { ...p, [campo]: valor } : p)));

  return (
    <form
      // Sin `action`: así React no vacía el formulario si hay error
      onSubmit={(event) => {
        event.preventDefault();
        const datos = new FormData(event.currentTarget);
        startTransition(() => accion(datos));
      }}
      className="flex flex-col gap-6"
    >
      {cirugia ? <input type="hidden" name="id" value={cirugia.id} /> : null}

      <section className={`${CARD} flex flex-col gap-5 p-6`}>
        <h2 className="text-title-lg text-on-surface">Datos de la cirugía</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Campo etiqueta="Paciente" className="sm:col-span-2 lg:col-span-1">
            {cirugia ? (
              <input value={cirugia.paciente?.nombre ?? "—"} readOnly disabled className={CAMPO} />
            ) : (
              <select
                name="paciente"
                required
                defaultValue={pacienteInicial ?? ""}
                className={CAMPO}
              >
                <option value="" disabled>
                  {pacientes.length ? "Elige al paciente" : "No hay pacientes disponibles"}
                </option>
                {pacientes.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nombre} ({p.edad} años){p.expediente ? ` · ${p.expediente}` : ""}
                  </option>
                ))}
              </select>
            )}
          </Campo>
          <Campo etiqueta="Procedimiento" className="sm:col-span-2">
            <input
              name="procedimiento"
              required
              autoComplete="off"
              defaultValue={cirugia?.procedimiento}
              placeholder="Ej. Colecistectomía laparoscópica"
              className={CAMPO}
            />
          </Campo>
          <Campo etiqueta="Fecha">
            <input
              name="fecha"
              type="date"
              required
              defaultValue={cirugia?.fecha ?? hoy}
              className={CAMPO}
            />
          </Campo>
          <Campo etiqueta="Hora programada" opcional>
            <input
              name="hora"
              type="time"
              defaultValue={cirugia?.hora?.slice(0, 5) ?? ""}
              className={CAMPO}
            />
          </Campo>
          <Campo etiqueta="Sala" opcional>
            <input name="sala" autoComplete="off" defaultValue={cirugia?.sala} className={CAMPO} />
          </Campo>
          <Campo etiqueta="Notas" opcional className="sm:col-span-2 lg:col-span-3">
            <textarea
              name="notas"
              rows={3}
              defaultValue={cirugia?.notas}
              className={`${CAMPO} resize-y`}
            />
          </Campo>
        </div>
      </section>

      <section className={`${CARD} flex flex-col gap-4 p-6`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-title-lg text-on-surface">Personal asignado</h2>
            <p className="text-body-sm text-on-surface-variant">
              Los renglones sin nombre no se guardan.
            </p>
          </div>
          <Button
            variant="secondary"
            icon="add"
            onClick={() => {
              setPersonal((lista) => [...lista, { nombre: "", rol: "", key: siguiente }]);
              setSiguiente((n) => n + 1);
            }}
          >
            Agregar persona
          </Button>
        </div>
        <datalist id="roles-cirugia">
          {ROLES.map((rol) => (
            <option key={rol} value={rol} />
          ))}
        </datalist>
        <ul className="flex flex-col gap-3">
          {personal.map((p, i) => (
            <li key={p.key} className="grid grid-cols-[1fr_1fr_auto] items-center gap-3">
              <input
                name="personal_nombre"
                autoComplete="off"
                aria-label={`Nombre, persona ${i + 1}`}
                placeholder="Nombre"
                value={p.nombre}
                onChange={(e) => cambiar(p.key, "nombre", e.target.value)}
                className={CAMPO}
              />
              <input
                name="personal_rol"
                list="roles-cirugia"
                autoComplete="off"
                aria-label={`Rol, persona ${i + 1}`}
                placeholder="Rol"
                value={p.rol}
                onChange={(e) => cambiar(p.key, "rol", e.target.value)}
                className={CAMPO}
              />
              <button
                type="button"
                onClick={() => setPersonal((lista) => lista.filter((x) => x.key !== p.key))}
                aria-label={`Quitar persona ${i + 1}`}
                className="inline-flex h-9 w-9 items-center justify-center rounded-control text-on-surface-variant transition-colors hover:bg-error-container hover:text-on-error-container"
              >
                <Icon name="delete" className="text-[20px]" />
              </button>
            </li>
          ))}
        </ul>
      </section>

      <ErrorFormulario>{estado.error}</ErrorFormulario>

      <div className="flex justify-end">
        <Button type="submit" icon="save" disabled={enviando} className="disabled:opacity-60">
          {enviando ? "Guardando…" : cirugia ? "Guardar cambios" : "Programar cirugía"}
        </Button>
      </div>
    </form>
  );
}
