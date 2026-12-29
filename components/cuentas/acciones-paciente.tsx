"use client";

import { useRef, useState, useTransition, type FormEvent } from "react";
import {
  cargarTarifa,
  cobrarEstancias,
  darAlta,
  eliminarCargo,
  resumenAlta,
  trasladarPaciente,
  type EstadoAccion,
  type ResumenAlta,
} from "@/app/(panel)/pacientes/cuenta-actions";
import { Button } from "@/components/ui/button";
import { CAMPO } from "@/components/ui/estilos";
import { Icon } from "@/components/ui/icon";
import { Campo, ErrorFormulario, Modal, useAviso } from "@/components/ui/modal";
import {
  dinero,
  textoPrecio,
  formatoCantidad,
  momentoParaFormulario,
  type InsumoSinCargar,
  type Tarifa,
} from "@/lib/cuentas-formato";

/** Botón "Trasladar" con el diálogo para elegir zona y hora. */
export function Trasladar({
  pacienteId,
  zonaActual,
  zonas,
}: {
  pacienteId: number;
  zonaActual: string;
  zonas: { slug: string; nombre: string }[];
}) {
  const [abierto, setAbierto] = useState(false);
  const [aviso, setAviso] = useAviso();
  return (
    <>
      <Button variant="secondary" icon="swap_horiz" onClick={() => setAbierto(true)}>
        Trasladar
      </Button>
      {abierto ? (
        <Modal
          titulo="Trasladar a otra zona"
          descripcion="Se cierra la estancia en la zona actual y se abre en la nueva, a esta hora."
          onClose={() => setAbierto(false)}
        >
          <FormMovimiento
            accion={trasladarPaciente}
            pacienteId={pacienteId}
            boton="Trasladar"
            onDone={(m) => {
              setAbierto(false);
              setAviso(m);
            }}
          >
            <Campo etiqueta="Pasa a">
              <select name="zona" required defaultValue="" className={CAMPO}>
                <option value="" disabled>
                  Elige una zona
                </option>
                {zonas
                  .filter((z) => z.slug !== zonaActual)
                  .map((z) => (
                    <option key={z.slug} value={z.slug}>
                      {z.nombre}
                    </option>
                  ))}
              </select>
            </Campo>
          </FormMovimiento>
        </Modal>
      ) : null}
      {aviso}
    </>
  );
}

/**
 * Botón "Dar de alta": antes de confirmar muestra cómo queda la cuenta, con
 * la estancia que falta por cobrar a esa hora de salida.
 */
export function DarAlta({
  pacienteId,
  nombre,
  nombresZona,
}: {
  pacienteId: number;
  nombre: string;
  nombresZona: Record<string, string>;
}) {
  const [abierto, setAbierto] = useState(false);
  const [aviso, setAviso] = useAviso();
  const [momento, setMomento] = useState("");
  const [resumen, setResumen] = useState<ResumenAlta | null>(null);
  const [cobrar, setCobrar] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [enviando, startTransition] = useTransition();
  // Solo cuenta la respuesta de la última hora elegida
  const consulta = useRef(0);

  const calcular = async (hora: string) => {
    const turno = ++consulta.current;
    setMomento(hora);
    setResumen(null);
    setError(null);
    if (!hora) return;
    try {
      const r = await resumenAlta(pacienteId, hora);
      if (turno !== consulta.current) return;
      if (r.error === null) setResumen(r.resumen);
      else setError(r.error);
    } catch {
      if (turno === consulta.current) setError("No se pudo calcular la cuenta. Intenta de nuevo.");
    }
  };

  const abrir = () => {
    setCobrar(true);
    setAbierto(true);
    void calcular(momentoParaFormulario());
  };

  const enviar = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const datos = new FormData(event.currentTarget);
    startTransition(async () => {
      const r = await darAlta({ error: null }, datos);
      if (r.error) return setError(r.error);
      setAbierto(false);
      setAviso(r.mensaje ?? "Listo");
    });
  };

  const porCobrar = resumen?.estancias.some((e) => !e.ya_cargada && e.importe !== null) ?? false;

  return (
    <>
      <Button variant="secondary" icon="logout" onClick={abrir}>
        Dar de alta
      </Button>
      {abierto ? (
        <Modal
          titulo={`Dar de alta a ${nombre}`}
          descripcion="Se cierra su estancia. Después solo Dirección puede agregarle cargos."
          onClose={() => setAbierto(false)}
        >
          <form onSubmit={enviar} className="flex flex-col gap-4">
            <input type="hidden" name="paciente" value={pacienteId} />
            <Campo etiqueta="Fecha y hora">
              <input
                name="momento"
                type="datetime-local"
                required
                value={momento}
                onChange={(e) => void calcular(e.target.value)}
                className={CAMPO}
              />
            </Campo>

            {resumen ? (
              <>
                {resumen.estancias.length > 0 ? (
                  <div className="flex flex-col gap-3 rounded-md bg-surface-container-low p-3.5">
                    <ul className="flex flex-col gap-2 text-body-sm">
                      {resumen.estancias.map((e) => (
                        <li
                          key={`${e.estancia_id}-${e.tarifa_id}`}
                          className="flex items-start justify-between gap-3"
                        >
                          <span className="text-on-surface">
                            {e.concepto}
                            <span className="block text-on-surface-variant">
                              {nombresZona[e.zona_slug] ?? e.zona_slug} · {formatoCantidad(e.horas)} h
                              {e.ya_cargada
                                ? ` · ya hay ${dinero.format(e.cargado)} en la cuenta; si no corresponde a estas horas, quita ese cargo primero`
                                : ""}
                            </span>
                          </span>
                          <span className="shrink-0 text-on-surface tabular-nums">
                            {e.importe === null ? "Sin precio" : dinero.format(e.importe)}
                          </span>
                        </li>
                      ))}
                    </ul>
                    {porCobrar ? (
                      <label className="flex items-center gap-2 text-label-md text-on-surface">
                        <input
                          type="checkbox"
                          name="cobrar_estancia"
                          checked={cobrar}
                          onChange={(e) => setCobrar(e.target.checked)}
                          className="h-4 w-4 accent-primary"
                        />
                        Cargar a la cuenta la estancia que falta
                      </label>
                    ) : null}
                  </div>
                ) : null}

                <AvisoSinCargar insumos={resumen.sinCargar} />

                <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-1 text-body-md tabular-nums">
                  <dt className="text-on-surface-variant">Registrado hasta ahora (con IVA)</dt>
                  <dd className="text-right text-on-surface">{dinero.format(resumen.registrado)}</dd>
                  <dt className="text-title-md text-on-surface">Cuenta final</dt>
                  <dd className="text-right text-title-md text-on-surface">
                    {dinero.format(cobrar ? resumen.conEstancia : resumen.registrado)}
                  </dd>
                </dl>
              </>
            ) : error ? null : (
              <p className="text-body-md text-on-surface-variant">Calculando la cuenta…</p>
            )}

            <ErrorFormulario>{error}</ErrorFormulario>
            <div className="flex justify-end">
              <Button type="submit" disabled={enviando || !resumen} className="disabled:opacity-60">
                {enviando ? "Guardando…" : "Dar de alta"}
              </Button>
            </div>
          </form>
        </Modal>
      ) : null}
      {aviso}
    </>
  );
}

/** Lo recibido en pedidos para el paciente que nadie cargó a su cuenta. */
export function AvisoSinCargar({ insumos }: { insumos: InsumoSinCargar[] }) {
  if (insumos.length === 0) return null;
  return (
    <div className="flex flex-col gap-1 rounded-md bg-warning-container p-3.5 text-body-sm text-on-warning-container">
      <p className="text-label-md">Se pidió para este paciente y no está en su cuenta:</p>
      <ul className="list-disc pl-5">
        {insumos.map((i) => (
          <li key={i.nombre}>
            {i.nombre} ({formatoCantidad(i.cantidad)})
          </li>
        ))}
      </ul>
      <p>Si se usó, regístralo con “Registrar cargo”.</p>
    </div>
  );
}

/** Para un alta ya dada sin cobrar la estancia. Solo Dirección. */
export function CobrarEstancias({ pacienteId }: { pacienteId: number }) {
  const [error, setError] = useState<string | null>(null);
  const [enviando, startTransition] = useTransition();

  const cobrar = () => {
    const datos = new FormData();
    datos.set("paciente", String(pacienteId));
    startTransition(async () => {
      const r = await cobrarEstancias({ error: null }, datos);
      setError(r.error);
    });
  };

  return (
    <div className="flex flex-col items-start gap-2">
      <Button icon="add" onClick={cobrar} disabled={enviando} className="disabled:opacity-60">
        {enviando ? "Cargando…" : "Cargar estancia a la cuenta"}
      </Button>
      <ErrorFormulario>{error}</ErrorFormulario>
    </div>
  );
}

function FormMovimiento({
  accion,
  pacienteId,
  boton,
  onDone,
  children,
}: {
  accion: (prev: EstadoAccion, datos: FormData) => Promise<EstadoAccion>;
  pacienteId: number;
  boton: string;
  onDone: (mensaje: string) => void;
  children?: React.ReactNode;
}) {
  const [error, setError] = useState<string | null>(null);
  const [enviando, startTransition] = useTransition();

  const enviar = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const datos = new FormData(event.currentTarget);
    startTransition(async () => {
      const r = await accion({ error: null }, datos);
      if (r.error) setError(r.error);
      else onDone(r.mensaje ?? "Listo");
    });
  };

  return (
    <form onSubmit={enviar} className="flex flex-col gap-4">
      <input type="hidden" name="paciente" value={pacienteId} />
      {children}
      <Campo etiqueta="Fecha y hora">
        <input
          name="momento"
          type="datetime-local"
          required
          defaultValue={momentoParaFormulario()}
          className={CAMPO}
        />
      </Campo>
      <ErrorFormulario>{error}</ErrorFormulario>
      <div className="flex justify-end">
        <Button type="submit" disabled={enviando} className="disabled:opacity-60">
          {enviando ? "Guardando…" : boton}
        </Button>
      </div>
    </form>
  );
}

/** Botón para quitar un cargo, con confirmación. */
export function EliminarCargo({ id, concepto }: { id: number; concepto: string }) {
  const [confirmando, setConfirmando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enviando, startTransition] = useTransition();

  const eliminar = () => {
    const datos = new FormData();
    datos.set("id", String(id));
    startTransition(async () => {
      const r = await eliminarCargo({ error: null }, datos);
      if (r.error) setError(r.error);
      else setConfirmando(false);
    });
  };

  if (!confirmando) {
    return (
      <button
        type="button"
        onClick={() => setConfirmando(true)}
        aria-label={`Quitar ${concepto}`}
        className="inline-flex h-8 w-8 items-center justify-center rounded-control text-on-surface-variant transition-colors hover:bg-error-container hover:text-on-error-container print:hidden"
      >
        <Icon name="delete" className="text-[18px]" />
      </button>
    );
  }
  return (
    <span className="inline-flex flex-col items-end gap-1 print:hidden">
      <span className="inline-flex items-center gap-2">
        <button
          type="button"
          onClick={() => setConfirmando(false)}
          disabled={enviando}
          className="text-label-md text-on-surface-variant hover:underline"
        >
          No
        </button>
        <button
          type="button"
          onClick={eliminar}
          disabled={enviando}
          className="text-label-md text-error hover:underline"
        >
          {enviando ? "Quitando…" : "Quitar"}
        </button>
      </span>
      {error ? <span className="max-w-48 text-body-sm whitespace-normal text-error">{error}</span> : null}
    </span>
  );
}

/**
 * Carga de una vez el uso de equipo por hora de la cirugía (sala,
 * anestesia, electrocauterio, monitor…), con las horas del tiempo quirúrgico.
 */
export function CargarEquipo({
  pacienteId,
  cirugiaId,
  tarifas,
  horas,
  yaCargadas,
}: {
  pacienteId: number;
  cirugiaId: number;
  /** Tarifas por hora de la zona de la cirugía */
  tarifas: Tarifa[];
  /** Horas a cobrar (tiempo quirúrgico redondeado) */
  horas: number;
  /** Tarifas que ya tienen cargo en esta cirugía */
  yaCargadas: number[];
}) {
  const [abierto, setAbierto] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enviando, startTransition] = useTransition();
  const [aviso, setAviso] = useAviso();

  if (tarifas.length === 0) return null;

  const enviar = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const datos = new FormData(event.currentTarget);
    const elegidas = datos.getAll("tarifa").map(String);
    if (elegidas.length === 0) {
      setError("Elige al menos un concepto.");
      return;
    }
    startTransition(async () => {
      let hechos = 0;
      for (const tarifa of elegidas) {
        const uno = new FormData();
        uno.set("paciente", String(pacienteId));
        uno.set("cirugia", String(cirugiaId));
        uno.set("tarifa", tarifa);
        uno.set("cantidad", String(datos.get(`horas-${tarifa}`) ?? ""));
        uno.set("detalle", "Tiempo quirúrgico");
        const r = await cargarTarifa({ error: null }, uno);
        if (r.error) {
          setError(hechos ? `Se cargaron ${hechos}; luego falló: ${r.error}` : r.error);
          return;
        }
        hechos += 1;
      }
      setAbierto(false);
      setAviso(`${hechos} ${hechos === 1 ? "cargo registrado" : "cargos registrados"}`);
    });
  };

  return (
    <>
      <Button variant="secondary" icon="schedule" onClick={() => setAbierto(true)}>
        Cargar uso de equipo
      </Button>
      {abierto ? (
        <Modal
          titulo="Cargar uso de equipo"
          descripcion={`Tiempo quirúrgico a cobrar: ${formatoCantidad(horas)} h (redondeado a la media hora).`}
          ancho="max-w-xl"
          onClose={() => setAbierto(false)}
        >
          <form onSubmit={enviar} className="flex flex-col gap-4">
            <ul className="flex flex-col divide-y divide-outline-variant/40">
              {tarifas.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-3 py-2.5">
                  <label className="flex items-center gap-3 text-body-md text-on-surface">
                    <input
                      type="checkbox"
                      name="tarifa"
                      value={t.id}
                      defaultChecked={!yaCargadas.includes(t.id)}
                      className="h-4 w-4 accent-primary"
                    />
                    <span>
                      {t.nombre}
                      <span className="block text-body-sm text-on-surface-variant">
                        {textoPrecio(t)}
                        {yaCargadas.includes(t.id) ? " · ya tiene un cargo en esta cirugía" : ""}
                      </span>
                    </span>
                  </label>
                  <input
                    name={`horas-${t.id}`}
                    type="number"
                    min={0.25}
                    step="0.25"
                    defaultValue={horas}
                    aria-label={`Horas de ${t.nombre}`}
                    className={`${CAMPO} w-24! tabular-nums`}
                  />
                </li>
              ))}
            </ul>
            <ErrorFormulario>{error}</ErrorFormulario>
            <div className="flex justify-end">
              <Button type="submit" icon="save" disabled={enviando} className="disabled:opacity-60">
                {enviando ? "Guardando…" : "Cargar a la cuenta"}
              </Button>
            </div>
          </form>
        </Modal>
      ) : null}
      {aviso}
    </>
  );
}

