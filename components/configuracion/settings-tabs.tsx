"use client";

import { useState, type KeyboardEvent } from "react";
import { Icon } from "@/components/ui/icon";
import { StatusBadge } from "@/components/ui/status-badge";
import { TableFooter } from "@/components/ui/table-footer";
import type { Zone } from "@/lib/dashboard-data";
import type { SystemUser } from "@/lib/users-data";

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
  users,
  zones,
}: {
  users: SystemUser[];
  zones: Zone[];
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
          <UsersTable initialUsers={users} zones={zones} />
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
  initialUsers,
  zones,
}: {
  initialUsers: SystemUser[];
  zones: Zone[];
}) {
  // El cambio de estado es local: se pierde al recargar (aún no hay backend)
  const [users, setUsers] = useState(initialUsers);
  const zoneName = new Map(zones.map((zone) => [zone.slug, zone.name]));

  const toggleActive = (id: string) =>
    setUsers((current) =>
      current.map((user) =>
        user.id === id ? { ...user, active: !user.active } : user,
      ),
    );

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead className="border-b border-outline-variant/60 bg-surface-container-low">
            <tr>
              {["Nombre", "Rol", "Zona asignada", "Estado"].map((heading) => (
                <th
                  key={heading}
                  scope="col"
                  className="px-5 py-3.5 text-label-md whitespace-nowrap text-on-surface-variant"
                >
                  {heading}
                </th>
              ))}
              <th
                scope="col"
                className="px-5 py-3.5 text-right text-label-md text-on-surface-variant"
              >
                Acciones
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant/40">
            {users.map((user) => (
              <tr
                key={user.id}
                className="transition-colors hover:bg-surface-container-low/60"
              >
                <td className="px-5 py-3.5">
                  <p className="text-body-md font-medium text-on-surface">
                    {user.name}
                  </p>
                  <span className="text-body-sm text-on-surface-variant">
                    {user.email}
                  </span>
                </td>
                <td className="px-5 py-3.5 text-body-md text-on-surface">
                  {user.role}
                </td>
                <td className="px-5 py-3.5 text-body-md text-on-surface-variant">
                  {user.zoneSlug
                    ? (zoneName.get(user.zoneSlug) ?? "—")
                    : "Todas las zonas"}
                </td>
                <td className="px-5 py-3.5 whitespace-nowrap">
                  <StatusBadge compact tone={user.active ? "success" : "neutral"}>
                    {user.active ? "Activo" : "Inactivo"}
                  </StatusBadge>
                </td>
                <td className="px-5 py-3.5 text-right whitespace-nowrap">
                  <button
                    type="button"
                    aria-label={`Editar a ${user.name}`}
                    className="mr-3 text-label-md text-primary hover:underline"
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleActive(user.id)}
                    aria-label={`${user.active ? "Desactivar" : "Reactivar"} a ${user.name}`}
                    className={`text-label-md ${
                      user.active
                        ? "text-on-surface-variant hover:text-error"
                        : "text-primary hover:underline"
                    }`}
                  >
                    {user.active ? "Desactivar" : "Reactivar"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <TableFooter
        summary={`Mostrando 1–${users.length} de ${users.length} usuarios`}
      />
    </>
  );
}
