"use client";

import { useState, useTransition, type FormEvent, type KeyboardEvent } from "react";
import { editarCuenta } from "@/app/(panel)/configuracion/actions";
import { Button } from "@/components/ui/button";
import { CAMPO } from "@/components/ui/estilos";
import { Icon } from "@/components/ui/icon";
import { Campo, ErrorFormulario, Modal, useAviso } from "@/components/ui/modal";
import { StatusBadge } from "@/components/ui/status-badge";
import { TableFooter } from "@/components/ui/table-footer";
import type { Perfil } from "@/lib/perfiles";
import type { Zona } from "@/lib/zonas";

const TABS = [
  { id: "usuarios", label: "Usuarios" },
  { id: "roles", label: "Roles y permisos" },
  { id: "zonas", label: "Zonas" },
  { id: "preferencias", label: "Preferencias generales" },
] as const;

type TabId = (typeof TABS)[number]["id"];

const CARD =
  "rounded-lg border border-outline-variant/60 bg-surface-container-lowest shadow-sm";

/** Pestañas de configuración; por ahora solo Usuarios tiene contenido. */
export function SettingsTabs({
  perfiles,
  zonas,
  sesionId,
  editable,
}: {
  perfiles: Perfil[];
  zonas: Zona[];
  /** Cuenta en sesión, para marcarla en la lista */
  sesionId: string;
  /** Dirección: puede editar nombre y correo */
  editable: boolean;
}) {
  const [tab, setTab] = useState<TabId>("usuarios");

  // Flechas izquierda/derecha mueven el foco entre pestañas
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step =
      event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (step === 0) return;
    const index = TABS.findIndex((t) => t.id === tab);
    const next = TABS[(index + step + TABS.length) % TABS.length];
    setTab(next.id);
    document.getElementById(`tab-${next.id}`)?.focus();
  };

  return (
    <>
      <div
        role="tablist"
        aria-label="Secciones de configuración"
        onKeyDown={onKeyDown}
        className="flex flex-wrap items-center gap-2 border-b border-outline-variant/60"
      >
        {TABS.map(({ id, label }) => {
          const selected = tab === id;
          return (
            <button
              key={id}
              id={`tab-${id}`}
              role="tab"
              type="button"
              aria-selected={selected}
              aria-controls="panel-configuracion"
              tabIndex={selected ? 0 : -1}
              onClick={() => setTab(id)}
              className={`-mb-px border-b-2 px-4 py-3 text-label-lg transition-colors ${
                selected
                  ? "border-primary text-primary"
                  : "border-transparent text-on-surface-variant hover:text-on-surface"
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      <div
        id="panel-configuracion"
        role="tabpanel"
        aria-labelledby={`tab-${tab}`}
        className={
          tab === "usuarios" ? `${CARD} overflow-hidden` : "flex flex-1 flex-col"
        }
      >
        {tab === "usuarios" ? (
          <UsersTable
            perfiles={perfiles}
            zonas={zonas}
            sesionId={sesionId}
            editable={editable}
          />
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-outline-variant bg-surface-container-lowest p-10 text-center">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-md bg-surface-container-low text-on-surface-variant">
              <Icon name="construction" />
            </span>
            <p className="text-title-md text-on-surface">
              Sección en construcción
            </p>
            <p className="max-w-sm text-body-md text-on-surface-variant">
              {TABS.find((t) => t.id === tab)?.label} todavía no está
              disponible.
            </p>
          </div>
        )}
      </div>
    </>
  );
}

function UsersTable({
  perfiles,
  zonas,
  sesionId,
  editable,
}: {
  perfiles: Perfil[];
  zonas: Zona[];
  sesionId: string;
  editable: boolean;
}) {
  const [editando, setEditando] = useState<Perfil | null>(null);
  const [aviso, setAviso] = useAviso();
  const zoneName = new Map(zonas.map((zona) => [zona.slug, zona.nombre]));

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead className="border-b border-outline-variant/60 bg-surface-container-low">
            <tr>
              {["Nombre", "Acceso", "Estado"].map((heading) => (
                <th
                  key={heading}
                  scope="col"
                  className="px-5 py-3.5 text-label-md whitespace-nowrap text-on-surface-variant"
                >
                  {heading}
                </th>
              ))}
              {editable ? (
                <th
                  scope="col"
                  className="px-5 py-3.5 text-right text-label-md text-on-surface-variant"
                >
                  Acciones
                </th>
              ) : null}
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant/40">
            {perfiles.map((perfil) => (
              <tr
                key={perfil.id}
                className="transition-colors hover:bg-surface-container-low/60"
              >
                <td className="px-5 py-3.5">
                  <p className="text-body-md font-medium text-on-surface">
                    {perfil.nombre || "Sin nombre"}
                    {perfil.id === sesionId ? (
                      <span className="text-body-sm font-normal text-on-surface-variant"> (tú)</span>
                    ) : null}
                  </p>
                  <span className="text-body-sm text-on-surface-variant">
                    {perfil.correo}
                  </span>
                </td>
                <td className="px-5 py-3.5 text-body-md text-on-surface-variant">
                  {perfil.direccion
                    ? "Dirección · todas las zonas"
                    : perfil.zona_slug
                      ? (zoneName.get(perfil.zona_slug) ?? perfil.zona_slug)
                      : "Sin zona asignada"}
                </td>
                <td className="px-5 py-3.5 whitespace-nowrap">
                  <StatusBadge compact tone={perfil.activo ? "success" : "neutral"}>
                    {perfil.activo ? "Activo" : "Inactivo"}
                  </StatusBadge>
                </td>
                {editable ? (
                  <td className="px-5 py-3.5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setEditando(perfil)}
                      aria-label={`Editar ${perfil.nombre || perfil.correo}`}
                      className="text-label-md text-primary hover:underline"
                    >
                      Editar
                    </button>
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <TableFooter
        summary={`${perfiles.length} ${perfiles.length === 1 ? "cuenta" : "cuentas"}`}
      />

      {editando ? (
        <EditarCuentaDialog
          key={editando.id}
          perfil={editando}
          esPropia={editando.id === sesionId}
          onClose={() => setEditando(null)}
          onDone={(mensaje) => {
            setEditando(null);
            setAviso(mensaje);
          }}
        />
      ) : null}

      {aviso}
    </>
  );
}

function EditarCuentaDialog({
  perfil,
  esPropia,
  onClose,
  onDone,
}: {
  perfil: Perfil;
  esPropia: boolean;
  onClose: () => void;
  onDone: (mensaje: string) => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [enviando, startTransition] = useTransition();

  const guardar = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const datos = new FormData(event.currentTarget);
    startTransition(async () => {
      const r = await editarCuenta({ error: null }, datos);
      if (r.error) setError(r.error);
      else onDone(r.mensaje ?? "Cuenta actualizada");
    });
  };

  return (
    <Modal
      titulo="Editar cuenta"
      descripcion="El correo es con el que se inicia sesión; la contraseña no cambia."
      onClose={onClose}
    >
      <form onSubmit={guardar} className="flex flex-col gap-4">
        <input type="hidden" name="id" value={perfil.id} />
        <Campo etiqueta="Nombre" ayuda="Como se muestra en el panel, p. ej. Quirófano.">
          <input
            name="nombre"
            required
            autoComplete="off"
            defaultValue={perfil.nombre}
            className={CAMPO}
          />
        </Campo>
        <Campo
          etiqueta="Correo"
          ayuda={
            esPropia
              ? "Es tu cuenta: la próxima vez entra con el correo nuevo."
              : "Avisa a la zona: la próxima vez entra con el correo nuevo."
          }
        >
          <input
            name="correo"
            type="email"
            required
            autoComplete="off"
            defaultValue={perfil.correo}
            className={CAMPO}
          />
        </Campo>

        <ErrorFormulario>{error}</ErrorFormulario>

        <div className="flex justify-end gap-2.5 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={enviando}>
            Cancelar
          </Button>
          <Button type="submit" icon="save" disabled={enviando} className="disabled:opacity-60">
            {enviando ? "Guardando…" : "Guardar cambios"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
