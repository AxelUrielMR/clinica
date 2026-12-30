"use client";

import { useState, useTransition, type FormEvent } from "react";
import { cargarInsumo, cargarTarifa } from "@/app/(panel)/pacientes/cuenta-actions";
import { BuscadorProducto } from "@/components/inventario/buscador-producto";
import { Button } from "@/components/ui/button";
import { CAMPO } from "@/components/ui/estilos";
import { Campo, ErrorFormulario, Modal, useAviso } from "@/components/ui/modal";
import {
  TASA_IVA,
  dinero,
  formatoCantidad,
  precioFlujo,
  precioTabulador,
  redondear,
  textoPrecio,
  type InsumoCargo,
  type Tarifa,
} from "@/lib/cuentas-formato";

type Tipo = "insumo" | "tarifa" | "ml";

/**
 * Botón "Registrar cargo" con su diálogo: un producto del inventario
 * (descuenta existencia), una tarifa de zona (horas, oxígeno, dietas…) o un
 * medicamento controlado por ml (con tabulador; no descuenta existencia).
 */
export function RegistrarCargo({
  pacienteId,
  cirugiaId,
  insumos,
  stockDeZona,
  tarifas,
  nombresZona,
  horasSugeridas,
  etiqueta = "Registrar cargo",
}: {
  pacienteId: number;
  /** El cargo se hizo en esta cirugía */
  cirugiaId?: number;
  /** Productos del stock de la cuenta */
  insumos: InsumoCargo[];
  /** La cuenta es de una zona: descuenta de su stock, no del almacén general */
  stockDeZona: boolean;
  /** Tarifas de las zonas donde ha estado el paciente */
  tarifas: Tarifa[];
  nombresZona: Record<string, string>;
  /** Para tarifas por hora: lo que lleva en la zona o en cirugía */
  horasSugeridas?: Record<string, number>;
  etiqueta?: string;
}) {
  const [abierto, setAbierto] = useState(false);
  const [tipo, setTipo] = useState<Tipo>("insumo");
  const [aviso, setAviso] = useAviso();
  const porMl = tarifas.filter((t) => t.unidad === "ml");
  const deUso = tarifas.filter((t) => t.unidad !== "ml");
  const tipos: [Tipo, string][] = [
    ["insumo", "Medicamento o material"],
    ["tarifa", "Uso de zona o equipo"],
  ];
  if (porMl.length > 0) tipos.push(["ml", "Controlado por ml"]);

  return (
    <>
      <Button icon="add" onClick={() => setAbierto(true)}>
        {etiqueta}
      </Button>
      {abierto ? (
        <Modal
          titulo={etiqueta}
          descripcion="Se suma a la cuenta del paciente, en la zona donde está. Lo que se pidió a Dirección para el paciente ya se cargó solo: no lo registres otra vez."
          ancho="max-w-2xl"
          onClose={() => setAbierto(false)}
        >
          <div role="tablist" aria-label="Tipo de cargo" className="flex flex-wrap gap-2">
            {tipos.map(([valor, texto]) => (
              <button
                key={valor}
                type="button"
                role="tab"
                aria-selected={tipo === valor}
                onClick={() => setTipo(valor)}
                className={`rounded-full border px-3.5 py-1.5 text-label-md transition-colors ${
                  tipo === valor
                    ? "border-primary bg-primary-container text-on-primary-container"
                    : "border-outline-variant text-on-surface-variant hover:bg-surface-container-low"
                }`}
              >
                {texto}
              </button>
            ))}
          </div>
          {tipo === "insumo" ? (
            <FormInsumo
              pacienteId={pacienteId}
              cirugiaId={cirugiaId}
              insumos={insumos}
              stockDeZona={stockDeZona}
              nombresZona={nombresZona}
              onDone={(m) => {
                setAbierto(false);
                setAviso(m);
              }}
            />
          ) : (
            <FormTarifa
              key={tipo}
              pacienteId={pacienteId}
              cirugiaId={cirugiaId}
              tarifas={tipo === "ml" ? porMl : deUso}
              nombresZona={nombresZona}
              horasSugeridas={horasSugeridas}
              onDone={(m) => {
                setAbierto(false);
                setAviso(m);
              }}
            />
          )}
        </Modal>
      ) : null}
      {aviso}
    </>
  );
}

function FormInsumo({
  pacienteId,
  cirugiaId,
  insumos,
  stockDeZona,
  nombresZona,
  onDone,
}: {
  pacienteId: number;
  cirugiaId?: number;
  insumos: InsumoCargo[];
  stockDeZona: boolean;
  nombresZona: Record<string, string>;
  onDone: (mensaje: string) => void;
}) {
  const [busqueda, setBusqueda] = useState("");
  const [elegido, setElegido] = useState<InsumoCargo | undefined>();
  const [cantidad, setCantidad] = useState("1");
  const [precioManual, setPrecioManual] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviando, startTransition] = useTransition();

  const precio = elegido?.precio ?? (precioManual === "" ? null : Number(precioManual));
  const lleva = elegido?.categoria === "Material";
  const importe = precio !== null && Number(cantidad) > 0 ? redondear(precio * Number(cantidad)) : null;

  const enviar = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const datos = new FormData(event.currentTarget);
    startTransition(async () => {
      const r = await cargarInsumo({ error: null }, datos);
      if (r.error) setError(r.error);
      else onDone(`Cargo registrado: ${elegido?.nombre ?? "insumo"}`);
    });
  };

  return (
    <form onSubmit={enviar} className="flex flex-col gap-4">
      <input type="hidden" name="paciente" value={pacienteId} />
      {cirugiaId ? <input type="hidden" name="cirugia" value={cirugiaId} /> : null}
      <input type="hidden" name="producto" value={elegido?.id ?? ""} />

      <Campo
        etiqueta="Producto"
        ayuda={
          stockDeZona
            ? "Se descuenta del stock de tu zona. Lo que no tengas, pídelo a Dirección para el paciente y se carga solo."
            : "Se descuenta del almacén general. Escribe el nombre o el código y elige de la lista."
        }
      >
        <BuscadorProducto
          productos={insumos}
          nombresZona={nombresZona}
          required
          autoFocus
          placeholder="Ej. Sutura Vicryl 2-0"
          texto={busqueda}
          elegido={elegido}
          onTexto={(texto) => {
            setBusqueda(texto);
            setElegido(undefined);
          }}
          onElegir={setElegido}
        />
      </Campo>

      {elegido ? (
        <dl className="grid grid-cols-2 gap-3 rounded-md bg-surface-container-low p-3.5 text-body-sm sm:grid-cols-4">
          <div>
            <dt className="text-label-md text-on-surface-variant">Categoría</dt>
            <dd className="text-on-surface">{elegido.categoria}</dd>
          </div>
          <div>
            <dt className="text-label-md text-on-surface-variant">Existencia</dt>
            <dd className="text-on-surface tabular-nums">
              {elegido.existencia} {elegido.unidad}
            </dd>
          </div>
          <div>
            <dt className="text-label-md text-on-surface-variant">De</dt>
            <dd className="text-on-surface">
              {elegido.zona_slug ? (nombresZona[elegido.zona_slug] ?? elegido.zona_slug) : "Almacén general"}
            </dd>
          </div>
          <div>
            <dt className="text-label-md text-on-surface-variant">IVA</dt>
            <dd className="text-on-surface">{lleva ? "16 % (material)" : "Sin IVA (medicamento)"}</dd>
          </div>
        </dl>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Campo etiqueta={`Cantidad${elegido ? ` (${elegido.unidad})` : ""}`}>
          <input
            name="cantidad"
            type="number"
            inputMode="numeric"
            required
            min={1}
            max={elegido?.existencia}
            step={1}
            value={cantidad}
            onChange={(e) => setCantidad(e.target.value)}
            className={`${CAMPO} tabular-nums`}
          />
        </Campo>
        {elegido && elegido.precio === null ? (
          <Campo
            etiqueta="Precio de venta (MXN, sin IVA)"
            ayuda="Este producto no tiene precio capturado en el inventario."
          >
            <input
              name="precio"
              type="number"
              required
              min={0}
              step="0.01"
              value={precioManual}
              onChange={(e) => setPrecioManual(e.target.value)}
              className={`${CAMPO} tabular-nums`}
            />
          </Campo>
        ) : (
          <Campo etiqueta="Precio de venta">
            <input
              readOnly
              disabled
              value={elegido?.precio != null ? dinero.format(elegido.precio) : "—"}
              className={`${CAMPO} tabular-nums`}
            />
          </Campo>
        )}
        <Campo
          etiqueta="Notas"
          opcional
          className="sm:col-span-2"
          ayuda={
            elegido?.categoria === "Medicamento controlado"
              ? "Medicamento controlado: anota lote, receta y quién lo administró."
              : undefined
          }
        >
          <input name="notas" autoComplete="off" className={CAMPO} />
        </Campo>
      </div>

      <Resumen importe={importe} llevaIva={lleva} />
      <ErrorFormulario>{error}</ErrorFormulario>

      <div className="flex justify-end">
        <Button
          type="submit"
          icon="save"
          disabled={enviando || !elegido}
          className="disabled:opacity-60"
        >
          {enviando ? "Guardando…" : "Cargar a la cuenta"}
        </Button>
      </div>
    </form>
  );
}

function FormTarifa({
  pacienteId,
  cirugiaId,
  tarifas,
  nombresZona,
  horasSugeridas = {},
  onDone,
}: {
  pacienteId: number;
  cirugiaId?: number;
  tarifas: Tarifa[];
  nombresZona: Record<string, string>;
  horasSugeridas?: Record<string, number>;
  onDone: (mensaje: string) => void;
}) {
  const [tarifaId, setTarifaId] = useState(tarifas[0]?.id ?? 0);
  const tarifa = tarifas.find((t) => t.id === tarifaId);
  const horas = tarifa ? horasSugeridas[tarifa.zona_slug] : undefined;
  const [cantidad, setCantidad] = useState(
    tarifa?.unidad === "hora" && horas ? String(horas) : "1",
  );
  const [litros, setLitros] = useState("");
  const [horasOxigeno, setHorasOxigeno] = useState(horas ? String(horas) : "1");
  const [error, setError] = useState<string | null>(null);
  const [enviando, startTransition] = useTransition();

  if (tarifas.length === 0) {
    return (
      <p className="text-body-md text-on-surface-variant">
        Las zonas donde ha estado el paciente no tienen costos registrados.
      </p>
    );
  }

  const porLitro = tarifa?.unidad === "litro-hora";
  const unidades = porLitro ? Number(litros) * Number(horasOxigeno) : Number(cantidad);
  let importe: number | null = null;
  if (tarifa && unidades > 0) {
    if (!tarifa.usa_tabulador) {
      importe = redondear(tarifa.precio * unidades);
    } else if (porLitro) {
      importe = precioFlujo(tarifa.tabulador, Number(litros), Number(horasOxigeno));
    } else {
      importe = precioTabulador(tarifa.tabulador, unidades);
    }
  }
  const sinPrecios = tarifa?.usa_tabulador === true && tarifa.tabulador.length === 0;
  const flujoMaximo = tarifa?.usa_tabulador ? tarifa.tabulador.at(-1)?.cantidad : undefined;

  const cambiarTarifa = (id: number) => {
    setTarifaId(id);
    const nueva = tarifas.find((t) => t.id === id);
    const sugeridas = nueva ? horasSugeridas[nueva.zona_slug] : undefined;
    setCantidad(nueva?.unidad === "hora" && sugeridas ? String(sugeridas) : "1");
    setHorasOxigeno(sugeridas ? String(sugeridas) : "1");
  };

  const enviar = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const datos = new FormData(event.currentTarget);
    startTransition(async () => {
      const r = await cargarTarifa({ error: null }, datos);
      if (r.error) setError(r.error);
      else onDone(`Cargo registrado: ${tarifa?.nombre ?? "servicio"}`);
    });
  };

  // Agrupadas por zona en el menú
  const zonas = [...new Set(tarifas.map((t) => t.zona_slug))];

  return (
    <form onSubmit={enviar} className="flex flex-col gap-4">
      <input type="hidden" name="paciente" value={pacienteId} />
      {cirugiaId ? <input type="hidden" name="cirugia" value={cirugiaId} /> : null}

      <Campo etiqueta="Concepto">
        <select
          name="tarifa"
          required
          value={tarifaId}
          onChange={(e) => cambiarTarifa(Number(e.target.value))}
          className={CAMPO}
        >
          {zonas.map((zona) => (
            <optgroup key={zona} label={nombresZona[zona] ?? zona}>
              {tarifas
                .filter((t) => t.zona_slug === zona)
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.nombre} — {textoPrecio(t)}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </Campo>

      {porLitro ? (
        <div className="grid grid-cols-2 gap-4">
          <Campo etiqueta="Litros por hora">
            <input
              name="litros"
              type="number"
              required
              min={0.01}
              max={flujoMaximo}
              step="0.01"
              value={litros}
              onChange={(e) => setLitros(e.target.value)}
              placeholder="Ej. 3"
              className={`${CAMPO} tabular-nums`}
            />
          </Campo>
          <Campo etiqueta="Horas">
            <input
              name="horas"
              type="number"
              required
              min={0.01}
              step="0.01"
              value={horasOxigeno}
              onChange={(e) => setHorasOxigeno(e.target.value)}
              className={`${CAMPO} tabular-nums`}
            />
          </Campo>
        </div>
      ) : (
        <Campo
          etiqueta={
            tarifa?.unidad === "hora"
              ? "Horas"
              : tarifa?.unidad === "servicio"
                ? "Servicios"
                : tarifa?.unidad === "ml"
                  ? "Mililitros"
                  : "Piezas"
          }
          ayuda={
            tarifa?.unidad === "hora" && horas
              ? `Sugerido: ${formatoCantidad(horas)} h (redondeado a la media hora).`
              : undefined
          }
        >
          <input
            name="cantidad"
            type="number"
            required
            min={0.01}
            step={tarifa?.unidad === "ml" ? "0.01" : tarifa?.unidad === "hora" ? "0.25" : "1"}
            value={cantidad}
            onChange={(e) => setCantidad(e.target.value)}
            className={`${CAMPO} tabular-nums`}
          />
        </Campo>
      )}

      <Campo
        etiqueta="Detalle"
        opcional
        ayuda={
          tarifa?.unidad === "ml"
            ? "Medicamento controlado: anota lote, receta y quién lo administró."
            : undefined
        }
      >
        <input
          name="detalle"
          autoComplete="off"
          placeholder={tarifa?.unidad === "ml" ? undefined : "Ej. Turno nocturno"}
          className={CAMPO}
        />
      </Campo>

      {sinPrecios ? (
        <p className="text-body-sm text-on-surface-variant">
          Este concepto todavía no tiene precios. Dirección los captura en la página de la zona.
        </p>
      ) : null}

      <Resumen importe={importe} llevaIva={tarifa?.lleva_iva ?? false} />
      <ErrorFormulario>{error}</ErrorFormulario>

      <div className="flex justify-end">
        <Button
          type="submit"
          icon="save"
          disabled={enviando || sinPrecios}
          className="disabled:opacity-60"
        >
          {enviando ? "Guardando…" : "Cargar a la cuenta"}
        </Button>
      </div>
    </form>
  );
}

function Resumen({ importe, llevaIva }: { importe: number | null; llevaIva: boolean }) {
  if (importe === null || Number.isNaN(importe)) return null;
  const iva = llevaIva ? redondear(importe * TASA_IVA) : 0;
  return (
    <p className="text-body-md text-on-surface tabular-nums">
      Importe: <strong>{dinero.format(importe)}</strong>
      {llevaIva ? (
        <span className="text-on-surface-variant">
          {" "}
          + IVA {dinero.format(iva)} = {dinero.format(importe + iva)}
        </span>
      ) : (
        <span className="text-on-surface-variant"> (sin IVA)</span>
      )}
    </p>
  );
}
