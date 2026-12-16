"use client";

import {
  useState,
  useTransition,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  cambiarActivoCuenta,
  crearCuenta,
  editarCuenta,
  eliminarZona,
  guardarZona,
  type EstadoAccion,
} from "@/app/(panel)/configuracion/actions";
import { Button } from "@/components/ui/button";
import { BOTON_PELIGRO, CAMPO, CARD } from "@/components/ui/estilos";
import { Icon } from "@/components/ui/icon";
import { Campo, ErrorFormulario, Modal, useAviso } from "@/components/ui/modal";
import { StatusBadge } from "@/components/ui/status-badge";
import { TableFooter, resumenPagina, usePaginacion } from "@/components/ui/table-footer";
import type { Perfil } from "@/lib/perfiles";
import type { Zona } from "@/lib/zonas";
import { ICONOS_ZONA, iconoDeZona } from "@/lib/zonas-formato";

const TABS = [
  { id: "usuarios", label: "Usuarios" },
  { id: "zonas", label: "Zonas" },
] as const;

export type TabId = (typeof TABS)[number]["id"];

const CELL = "px-5 py-3.5";

/** Pestañas de configuración: cuentas y zonas. Solo Dirección edita. */
export function SettingsTabs({
  perfiles,
  zonas,
  sesionId,
  editable,
  tabInicial = "usuarios",
}: {
  perfiles: Perfil[];
  zonas: Zona[];
  /** Cuenta en sesión, para marcarla en la lista */
  sesionId: string;
  /** Dirección: puede crear y editar */
  editable: boolean;
  tabInicial?: TabId;
}) {
  const [tab, setTab] = useState<TabId>(tabInicial);
  const [aviso, setAviso] = useAviso();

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
        className="flex flex-col gap-4"
      >
        {tab === "usuarios" ? (
          <Cuentas
            perfiles={perfiles}
            zonas={zonas}
            sesionId={sesionId}
            editable={editable}
            onAviso={setAviso}
          />
        ) : (
          <Zonas zonas={zonas} editable={editable} onAviso={setAviso} />
        )}
      </div>

      {aviso}
    </>
  );
}

/** Barra con descripción y botón principal de cada pestaña. */
function Encabezado({
  descripcion,
  accion,
}: {
  descripcion: string;
  accion?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
      <p className="max-w-2xl text-body-sm text-on-surface-variant">{descripcion}</p>
      {accion}
    </div>
  );
}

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
  return { error, setError, enviando, correr };
}

// Cuentas ---------------------------------------------------------------------

function textoAcceso(perfil: Perfil, zonaNombre: Map<string, string>) {
  if (perfil.direccion) return "Dirección · todas las zonas";
  if (!perfil.zona_slug) return "Sin zona asignada";
  return zonaNombre.get(perfil.zona_slug) ?? perfil.zona_slug;
}

function Cuentas({
  perfiles,
  zonas,
  sesionId,
  editable,
  onAviso,
}: {
  perfiles: Perfil[];
  zonas: Zona[];
  sesionId: string;
  editable: boolean;
  onAviso: (mensaje: string) => void;
}) {
  // undefined = cerrado; null = cuenta nueva
  const [editando, setEditando] = useState<Perfil | null | undefined>(undefined);
  const [visibles, paginacion] = usePaginacion(perfiles);
  const zonaNombre = new Map(zonas.map((zona) => [zona.slug, zona.nombre]));

  return (
    <>
      <Encabezado
        descripcion="Cada cuenta es de una zona y solo ve esa zona; Dirección ve todas. Al desactivar una cuenta, ya no puede entrar."
        accion={
          editable ? (
            <Button icon="person_add" onClick={() => setEditando(null)}>
              Nueva cuenta
            </Button>
          ) : null
        }
      />

      <div className={`${CARD} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead className="border-b border-outline-variant/60 bg-surface-container-low">
              <tr>
                {["Nombre", "Acceso", "Estado"].map((heading) => (
                  <th
                    key={heading}
                    scope="col"
                    className={`${CELL} text-label-md whitespace-nowrap text-on-surface-variant`}
                  >
                    {heading}
                  </th>
                ))}
                {editable ? (
                  <th scope="col" className={`${CELL} text-right text-label-md text-on-surface-variant`}>
                    Acciones
                  </th>
                ) : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/40">
              {visibles.map((perfil) => (
                <FilaCuenta
                  key={perfil.id}
                  perfil={perfil}
                  acceso={textoAcceso(perfil, zonaNombre)}
                  esPropia={perfil.id === sesionId}
                  editable={editable}
                  onEditar={() => setEditando(perfil)}
                  onAviso={onAviso}
                />
              ))}
            </tbody>
          </table>
        </div>
        <TableFooter summary={resumenPagina(paginacion, ["cuenta", "cuentas"])} paginacion={paginacion} />
      </div>

      {editando !== undefined ? (
        <CuentaDialog
          key={editando?.id ?? "nueva"}
          perfil={editando}
          zonas={zonas}
          esPropia={editando?.id === sesionId}
          onClose={() => setEditando(undefined)}
          onDone={(mensaje) => {
            setEditando(undefined);
            onAviso(mensaje);
          }}
        />
      ) : null}
    </>
  );
}

function FilaCuenta({
  perfil,
  acceso,
  esPropia,
  editable,
  onEditar,
  onAviso,
}: {
  perfil: Perfil;
  acceso: string;
  esPropia: boolean;
  editable: boolean;
  onEditar: () => void;
  onAviso: (mensaje: string) => void;
}) {
  const { error, enviando, correr } = useAccion(cambiarActivoCuenta, onAviso);
  const nombre = perfil.nombre || perfil.correo;

  const alternar = () => {
    const datos = new FormData();
    datos.set("id", perfil.id);
    datos.set("activo", String(!perfil.activo));
    correr(datos, perfil.activo ? "Cuenta desactivada" : "Cuenta reactivada");
  };

  return (
    <tr className="transition-colors hover:bg-surface-container-low/60">
      <td className={CELL}>
        <p className="text-body-md font-medium text-on-surface">
          {perfil.nombre || "Sin nombre"}
          {esPropia ? (
            <span className="text-body-sm font-normal text-on-surface-variant"> (tú)</span>
          ) : null}
        </p>
        <span className="text-body-sm text-on-surface-variant">{perfil.correo}</span>
      </td>
      <td className={`${CELL} text-body-md text-on-surface-variant`}>{acceso}</td>
      <td className={`${CELL} whitespace-nowrap`}>
        <StatusBadge compact tone={perfil.activo ? "success" : "neutral"}>
          {perfil.activo ? "Activa" : "Desactivada"}
        </StatusBadge>
      </td>
      {editable ? (
        <td className={`${CELL} text-right whitespace-nowrap`}>
          <button
            type="button"
            onClick={onEditar}
            aria-label={`Editar ${nombre}`}
            className="mr-3 text-label-md text-primary hover:underline"
          >
            Editar
          </button>
          {esPropia ? null : (
            <button
              type="button"
              onClick={alternar}
              disabled={enviando}
              aria-label={`${perfil.activo ? "Desactivar" : "Reactivar"} ${nombre}`}
              className={`text-label-md disabled:opacity-60 ${
                perfil.activo
                  ? "text-on-surface-variant hover:text-error"
                  : "text-primary hover:underline"
              }`}
            >
              {enviando ? "…" : perfil.activo ? "Desactivar" : "Reactivar"}
            </button>
          )}
          {error ? (
            <p role="alert" className="mt-1 text-body-sm whitespace-normal text-error">
              {error}
            </p>
          ) : null}
        </td>
      ) : null}
    </tr>
  );
}

function CuentaDialog({
  perfil,
  zonas,
  esPropia,
  onClose,
  onDone,
}: {
  /** null = cuenta nueva */
  perfil: Perfil | null;
  zonas: Zona[];
  esPropia: boolean;
  onClose: () => void;
  onDone: (mensaje: string) => void;
}) {
  const nueva = perfil === null;
  const { error, setError, enviando, correr } = useAccion(
    nueva ? crearCuenta : editarCuenta,
    onDone,
  );

  const guardar = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const datos = new FormData(event.currentTarget);
    if (datos.get("contrasena") !== datos.get("confirmar")) {
      setError("Las contraseñas no coinciden.");
      return;
    }
    correr(datos, nueva ? "Cuenta creada" : "Cuenta actualizada");
  };

  const accesoInicial = perfil?.direccion ? "direccion" : (perfil?.zona_slug ?? "");

  return (
    <Modal
      titulo={nueva ? "Nueva cuenta" : "Editar cuenta"}
      descripcion={
        nueva
          ? "La cuenta entra con este correo y contraseña. Compártelos con la zona."
          : "El correo es con el que se inicia sesión."
      }
      onClose={onClose}
    >
      <form onSubmit={guardar} className="flex flex-col gap-4">
        {perfil ? (
          <>
            <input type="hidden" name="id" value={perfil.id} />
            <input type="hidden" name="activo" value={String(perfil.activo)} />
          </>
        ) : null}
        <Campo etiqueta="Nombre" ayuda="Como se muestra en el panel, p. ej. Quirófano.">
          <input
            name="nombre"
            required
            autoComplete="off"
            defaultValue={perfil?.nombre}
            className={CAMPO}
          />
        </Campo>
        <Campo
          etiqueta="Correo"
          ayuda={
            nueva
              ? undefined
              : esPropia
                ? "Es tu cuenta: la próxima vez entra con el correo nuevo."
                : "Si lo cambias, avisa a la zona: la próxima vez entra con el correo nuevo."
          }
        >
          <input
            name="correo"
            type="email"
            required
            autoComplete="off"
            defaultValue={perfil?.correo}
            placeholder="zona@angeles.com"
            className={CAMPO}
          />
        </Campo>
        <Campo
          etiqueta="Acceso"
          ayuda={esPropia ? "No puedes quitarte el acceso de Dirección." : undefined}
        >
          <select
            name="acceso"
            required
            defaultValue={accesoInicial}
            disabled={esPropia}
            className={CAMPO}
          >
            <option value="" disabled>
              Elige una zona…
            </option>
            {zonas.map((zona) => (
              <option key={zona.slug} value={zona.slug}>
                {zona.nombre}
              </option>
            ))}
            <option value="direccion">Dirección (todas las zonas)</option>
          </select>
          {/* Un select deshabilitado no se envía */}
          {esPropia ? <input type="hidden" name="acceso" value={accesoInicial} /> : null}
        </Campo>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Campo
            etiqueta={nueva ? "Contraseña" : "Nueva contraseña"}
            opcional={!nueva}
            ayuda={nueva ? "Mínimo 8 caracteres." : "Déjala vacía para no cambiarla."}
          >
            <input
              name="contrasena"
              type="password"
              required={nueva}
              minLength={8}
              autoComplete="new-password"
              className={CAMPO}
            />
          </Campo>
          <Campo etiqueta="Confirmar contraseña" opcional={!nueva}>
            <input
              name="confirmar"
              type="password"
              required={nueva}
              minLength={8}
              autoComplete="new-password"
              className={CAMPO}
            />
          </Campo>
        </div>

        <ErrorFormulario>{error}</ErrorFormulario>

        <div className="flex justify-end gap-2.5 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={enviando}>
            Cancelar
          </Button>
          <Button
            type="submit"
            icon={nueva ? "person_add" : "save"}
            disabled={enviando}
            className="disabled:opacity-60"
          >
            {enviando ? "Guardando…" : nueva ? "Crear cuenta" : "Guardar cambios"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

// Zonas -----------------------------------------------------------------------

function Zonas({
  zonas,
  editable,
  onAviso,
}: {
  zonas: Zona[];
  editable: boolean;
  onAviso: (mensaje: string) => void;
}) {
  // undefined = cerrado; null = zona nueva
  const [editando, setEditando] = useState<Zona | null | undefined>(undefined);
  const [visibles, paginacion] = usePaginacion(zonas);
  const siguienteOrden = Math.max(0, ...zonas.map((z) => z.orden)) + 1;

  return (
    <>
      <Encabezado
        descripcion="Las áreas del centro médico. El orden es el del menú y de las listas."
        accion={
          editable ? (
            <Button icon="add" onClick={() => setEditando(null)}>
              Agregar zona
            </Button>
          ) : null
        }
      />

      <div className={`${CARD} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead className="border-b border-outline-variant/60 bg-surface-container-low">
              <tr>
                {["Orden", "Zona", "Nombre corto", "Dirección web"].map((heading) => (
                  <th
                    key={heading}
                    scope="col"
                    className={`${CELL} text-label-md whitespace-nowrap text-on-surface-variant`}
                  >
                    {heading}
                  </th>
                ))}
                {editable ? (
                  <th scope="col" className={`${CELL} text-right text-label-md text-on-surface-variant`}>
                    Acciones
                  </th>
                ) : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/40">
              {visibles.map((zona) => (
                <tr key={zona.slug} className="transition-colors hover:bg-surface-container-low/60">
                  <td className={`${CELL} text-body-md text-on-surface-variant tabular-nums`}>
                    {zona.orden}
                  </td>
                  <td className={CELL}>
                    <span className="flex items-center gap-3">
                      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary-container text-on-primary-container">
                        <Icon name={iconoDeZona(zona.icono)} className="text-[18px]" />
                      </span>
                      <span className="text-body-md font-medium text-on-surface">{zona.nombre}</span>
                    </span>
                  </td>
                  <td className={`${CELL} text-body-md text-on-surface-variant`}>{zona.nombre_corto}</td>
                  <td className={`${CELL} text-body-sm text-on-surface-variant`}>
                    /zonas/{zona.slug}
                  </td>
                  {editable ? (
                    <td className={`${CELL} text-right`}>
                      <button
                        type="button"
                        onClick={() => setEditando(zona)}
                        aria-label={`Editar ${zona.nombre}`}
                        className="text-label-md text-primary hover:underline"
                      >
                        Editar
                      </button>
                    </td>
                  ) : null}
                </tr>
              ))}
              {zonas.length === 0 ? (
                <tr>
                  <td colSpan={5} className={`${CELL} text-body-md text-on-surface-variant`}>
                    Todavía no hay zonas.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <TableFooter summary={resumenPagina(paginacion, ["zona", "zonas"])} paginacion={paginacion} />
      </div>

      {editando !== undefined ? (
        <ZonaDialog
          key={editando?.slug ?? "nueva"}
          zona={editando}
          siguienteOrden={siguienteOrden}
          onClose={() => setEditando(undefined)}
          onDone={(mensaje) => {
            setEditando(undefined);
            onAviso(mensaje);
          }}
        />
      ) : null}
    </>
  );
}

function ZonaDialog({
  zona,
  siguienteOrden,
  onClose,
  onDone,
}: {
  /** null = zona nueva */
  zona: Zona | null;
  siguienteOrden: number;
  onClose: () => void;
  onDone: (mensaje: string) => void;
}) {
  const guardado = useAccion(guardarZona, onDone);
  const borrado = useAccion(eliminarZona, onDone);
  const [confirmando, setConfirmando] = useState(false);
  const enviando = guardado.enviando || borrado.enviando;

  const guardar = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    guardado.correr(new FormData(event.currentTarget), "Zona guardada");
  };

  const eliminar = () => {
    if (!zona) return;
    const datos = new FormData();
    datos.set("slug", zona.slug);
    borrado.correr(datos, "Zona eliminada");
  };

  return (
    <Modal
      titulo={zona ? "Editar zona" : "Agregar zona"}
      descripcion={
        zona
          ? `Su dirección web (/zonas/${zona.slug}) no cambia.`
          : "La dirección web de la zona se arma con su nombre y ya no cambia."
      }
      onClose={onClose}
    >
      <form onSubmit={guardar} className="flex flex-col gap-4">
        {zona ? <input type="hidden" name="slug" value={zona.slug} /> : null}
        <Campo etiqueta="Nombre">
          <input
            name="nombre"
            required
            autoComplete="off"
            defaultValue={zona?.nombre}
            placeholder="Ej. Central de enfermería (Urgencias)"
            className={CAMPO}
          />
        </Campo>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_7rem]">
          <Campo etiqueta="Nombre corto" opcional ayuda="Para filtros y tablas; si no, el nombre.">
            <input
              name="nombre_corto"
              autoComplete="off"
              defaultValue={zona?.nombre_corto}
              placeholder="Ej. Urgencias"
              className={CAMPO}
            />
          </Campo>
          <Campo etiqueta="Orden">
            <input
              name="orden"
              type="number"
              min={0}
              step={1}
              required
              defaultValue={zona?.orden ?? siguienteOrden}
              className={`${CAMPO} tabular-nums`}
            />
          </Campo>
        </div>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 text-label-md text-on-surface">Ícono</legend>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
            {ICONOS_ZONA.map(({ icono, label }) => (
              <label
                key={icono}
                title={label}
                className="flex cursor-pointer flex-col items-center gap-1 rounded-control border border-outline-variant p-2 text-on-surface-variant has-checked:border-primary has-checked:bg-primary-container has-checked:text-on-primary-container"
              >
                <input
                  type="radio"
                  name="icono"
                  value={icono}
                  required
                  defaultChecked={(zona ? iconoDeZona(zona.icono) : "domain") === icono}
                  className="sr-only"
                />
                <Icon name={icono} />
                <span className="sr-only">{label}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <ErrorFormulario>{guardado.error ?? borrado.error}</ErrorFormulario>

        {confirmando ? (
          <div className="flex flex-col gap-3 rounded-md bg-error-container/40 p-3.5">
            <p className="text-body-sm text-on-surface">
              ¿Eliminar <strong>{zona?.nombre}</strong>? Solo se puede si no tiene cuentas,
              pacientes, productos, pedidos ni costos.
            </p>
            <div className="flex justify-end gap-2.5">
              <Button variant="secondary" onClick={() => setConfirmando(false)} disabled={enviando}>
                Cancelar
              </Button>
              <Button icon="delete" onClick={eliminar} disabled={enviando} className={BOTON_PELIGRO}>
                {borrado.enviando ? "Eliminando…" : "Eliminar"}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            {zona ? (
              <Button variant="secondary" icon="delete" onClick={() => setConfirmando(true)}>
                Eliminar
              </Button>
            ) : (
              <span />
            )}
            <Button type="submit" icon="save" disabled={enviando} className="disabled:opacity-60">
              {guardado.enviando ? "Guardando…" : zona ? "Guardar cambios" : "Agregar zona"}
            </Button>
          </div>
        )}
      </form>
    </Modal>
  );
}
