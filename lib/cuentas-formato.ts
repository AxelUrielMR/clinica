/**
 * Modelo de la cuenta del paciente: tarifas de zona, estancias, cargos y
 * cirugías. Se puede usar en el cliente y en el servidor.
 *
 * IVA (16 %): por ley solo al material; los medicamentos (también los
 * controlados) van sin IVA. Cada tarifa dice si lleva IVA.
 */

import type { BadgeTone } from "@/components/ui/status-badge";

export const TASA_IVA = 0.16;

export const UNIDADES_TARIFA = [
  { value: "hora", label: "Por hora", suffix: "/ hora", corta: "h" },
  { value: "litro-hora", label: "Por litro por hora", suffix: "/ L por hora", corta: "L·h" },
  { value: "servicio", label: "Por servicio", suffix: "/ servicio", corta: "serv." },
  { value: "pieza", label: "Por pieza", suffix: "/ pieza", corta: "pzas" },
  { value: "ml", label: "Por ml (medicamento controlado)", suffix: "/ ml", corta: "ml" },
] as const;

export type UnidadTarifa = (typeof UNIDADES_TARIFA)[number]["value"];

export const UNIDAD_TARIFA = new Map(UNIDADES_TARIFA.map((u) => [u.value, u]));

/** Renglón de un tabulador: litros por hora, horas o ml → precio. */
export type FilaTabulador = {
  cantidad: number;
  precio: number;
  /** Solo oxígeno: precio de 24 horas; null = 24 × precio */
  precio_24h: number | null;
};

export type Tarifa = {
  id: number;
  zona_slug: string;
  /** Concepto que aparece en la cuenta, p. ej. "Uso de oxígeno" */
  nombre: string;
  unidad: UnidadTarifa;
  /** MXN por unidad de cobro, sin IVA */
  precio: number;
  /** Lo que le cuesta a la clínica; null = sin capturar */
  costo: number | null;
  lleva_iva: boolean;
  /** El precio sale de `tabulador`; `precio` no se usa */
  usa_tabulador: boolean;
  /** Se cobra sola al dar de alta, por el tiempo en la zona */
  es_estancia: boolean;
  /** Renglones de menor a mayor; vacío = Dirección no los ha capturado */
  tabulador: FilaTabulador[];
};

export type Estancia = {
  id: number;
  paciente_id: number;
  zona_slug: string;
  /** Marca de tiempo (ISO) */
  entrada: string;
  /** null = sigue en la zona */
  salida: string | null;
};

export const CATEGORIAS_CARGO = [
  "Material",
  "Medicamento",
  "Medicamento controlado",
  "Servicio",
] as const;

export type CategoriaCargo = (typeof CATEGORIAS_CARGO)[number];

export type Cargo = {
  id: number;
  paciente_id: number;
  estancia_id: number;
  zona_slug: string;
  cirugia_id: number | null;
  producto_id: number | null;
  tarifa_id: number | null;
  categoria: CategoriaCargo;
  concepto: string;
  /** P. ej. "3 L/h × 5 h" */
  detalle: string;
  cantidad: number;
  unidad: string;
  precio_unitario: number;
  lleva_iva: boolean;
  /** cantidad × precio, sin IVA */
  importe: number;
  notas: string;
  momento: string;
};

/** Producto que se puede cargar (función `insumos_para_cargo`). */
export type InsumoCargo = {
  id: number;
  codigo: string;
  nombre: string;
  categoria: Exclude<CategoriaCargo, "Servicio">;
  unidad: string;
  existencia: number;
  /** null = sin precio de venta capturado */
  precio: number | null;
  /** null = almacén general */
  zona_slug: string | null;
};

/** Tiempo en una zona que cobra estancia (función `estancias_por_cobrar`). */
export type EstanciaPorCobrar = {
  estancia_id: number;
  zona_slug: string;
  tarifa_id: number;
  concepto: string;
  /** Salida de la zona, o el momento del alta */
  fin: string;
  horas: number;
  /** null = el tabulador todavía no tiene precios */
  importe: number | null;
  lleva_iva: boolean;
  /** Alguien ya cargó esta tarifa desde que el paciente entró */
  ya_cargada: boolean;
  /** Lo que ya se cargó, sin IVA */
  cargado: number;
};

/** Recibido en pedidos para el paciente y que no está en su cuenta. */
export type InsumoSinCargar = { nombre: string; cantidad: number };

/** Los valores del enum `public.estado_cirugia`. */
export type EstadoCirugia = "programada" | "en-curso" | "terminada" | "cancelada";

export const ESTADO_CIRUGIA: Record<EstadoCirugia, { label: string; tone: BadgeTone }> = {
  programada: { label: "Programada", tone: "neutral" },
  "en-curso": { label: "En curso", tone: "warning" },
  terminada: { label: "Terminada", tone: "success" },
  cancelada: { label: "Cancelada", tone: "error" },
};

export type PersonalCirugia = { nombre: string; rol: string };

export type Cirugia = {
  id: number;
  paciente_id: number;
  zona_slug: string;
  procedimiento: string;
  /** YYYY-MM-DD */
  fecha: string;
  /** HH:MM:SS; null = sin hora */
  hora: string | null;
  sala: string;
  inicio: string | null;
  fin: string | null;
  estado: EstadoCirugia;
  notas: string;
  personal: PersonalCirugia[];
  paciente: { nombre: string; edad: number; expediente: string } | null;
};

// Cálculo de la cuenta ---------------------------------------------------------

export function redondear(monto: number) {
  return Math.round(monto * 100) / 100;
}

/**
 * Precio de una cantidad según el tabulador; null si no hay. Es la misma
 * regla que `precio_tabulador` en la base, que es la que cobra: sube al
 * renglón siguiente y, pasado el último, cobra bloques completos más el resto.
 */
export function precioTabulador(filas: FilaTabulador[], cantidad: number) {
  const tope = filas.at(-1);
  if (!tope || !(cantidad > 0)) return null;
  const bloques = Math.floor(redondear(cantidad) / tope.cantidad);
  const resto = redondear(cantidad - bloques * tope.cantidad);
  const extra = resto > 0 ? filas.find((f) => f.cantidad >= resto)!.precio : 0;
  return redondear(bloques * tope.precio + extra);
}

/**
 * Total de un flujo de oxígeno por esas horas: cada 24 horas completas al
 * precio del día y el resto por hora. null si el flujo no está en el
 * tabulador. La misma regla que `cargar_tarifa` en la base.
 */
export function precioFlujo(filas: FilaTabulador[], litros: number, horas: number) {
  if (!(litros > 0) || !(horas > 0)) return null;
  const fila = filas.find((f) => f.cantidad >= litros);
  if (!fila) return null;
  const dias = Math.floor(horas / 24);
  const resto = redondear(horas - dias * 24);
  return redondear(dias * (fila.precio_24h ?? 24 * fila.precio) + resto * fila.precio);
}

/** "$45.00 / hora", o "según tabulador". */
export function textoPrecio(tarifa: Tarifa) {
  if (tarifa.usa_tabulador) {
    return tarifa.tabulador.length > 0 ? "según tabulador" : "sin precios todavía";
  }
  return `${dinero.format(tarifa.precio)} ${UNIDAD_TARIFA.get(tarifa.unidad)?.suffix ?? ""}`;
}

export type Totales = {
  /** Suma de importes sin IVA */
  subtotal: number;
  /** Parte del subtotal que lleva IVA */
  gravado: number;
  iva: number;
  total: number;
};

export function totales(cargos: Pick<Cargo, "importe" | "lleva_iva">[]): Totales {
  let subtotal = 0;
  let gravado = 0;
  for (const cargo of cargos) {
    const importe = Number(cargo.importe);
    subtotal += importe;
    if (cargo.lleva_iva) gravado += importe;
  }
  subtotal = redondear(subtotal);
  gravado = redondear(gravado);
  const iva = redondear(gravado * TASA_IVA);
  return { subtotal, gravado, iva, total: redondear(subtotal + iva) };
}

export type GrupoCuenta = {
  estancia: Estancia;
  cargos: Cargo[];
  totales: Totales;
};

export type Cuenta = {
  /** Una por estancia, en orden de entrada */
  grupos: GrupoCuenta[];
  /** Subtotal (sin IVA) por categoría */
  porCategoria: { categoria: CategoriaCargo; subtotal: number }[];
  totales: Totales;
};

/** Divide los cargos por estancia (zona) y suma IVA y totales. */
export function calcularCuenta(estancias: Estancia[], cargos: Cargo[]): Cuenta {
  const porEstancia = new Map<number, Cargo[]>();
  for (const cargo of cargos) {
    const lista = porEstancia.get(cargo.estancia_id) ?? [];
    lista.push(cargo);
    porEstancia.set(cargo.estancia_id, lista);
  }

  const grupos = [...estancias]
    .sort((a, b) => a.entrada.localeCompare(b.entrada) || a.id - b.id)
    .map((estancia) => {
      const lista = (porEstancia.get(estancia.id) ?? []).sort((a, b) =>
        a.momento.localeCompare(b.momento),
      );
      return { estancia, cargos: lista, totales: totales(lista) };
    });

  const porCategoria = CATEGORIAS_CARGO.map((categoria) => ({
    categoria,
    subtotal: redondear(
      cargos
        .filter((c) => c.categoria === categoria)
        .reduce((suma, c) => suma + Number(c.importe), 0),
    ),
  })).filter((fila) => fila.subtotal > 0);

  // El total es la suma de las zonas, para que cuadre con cada subtotal
  const suma = grupos.reduce(
    (acc, g) => ({
      subtotal: acc.subtotal + g.totales.subtotal,
      gravado: acc.gravado + g.totales.gravado,
      iva: acc.iva + g.totales.iva,
      total: acc.total + g.totales.total,
    }),
    { subtotal: 0, gravado: 0, iva: 0, total: 0 },
  );

  return {
    grupos,
    porCategoria,
    totales: {
      subtotal: redondear(suma.subtotal),
      gravado: redondear(suma.gravado),
      iva: redondear(suma.iva),
      total: redondear(suma.total),
    },
  };
}

/** Totales de la cuenta si además se cobran las estancias que faltan. */
export function totalesConEstancias(
  estancias: Estancia[],
  cargos: Cargo[],
  porCobrar: EstanciaPorCobrar[],
): Totales {
  const extra = porCobrar
    .filter((e) => !e.ya_cargada && e.importe !== null)
    .map((e) => ({
      estancia_id: e.estancia_id,
      importe: e.importe,
      lleva_iva: e.lleva_iva,
      categoria: "Servicio",
      momento: e.fin,
    })) as Cargo[];
  return calcularCuenta(estancias, [...cargos, ...extra]).totales;
}

// Formato ----------------------------------------------------------------------

export const dinero = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });

const ZONA_HORARIA = "America/Mexico_City";

const fechaHoraLarga = new Intl.DateTimeFormat("es-MX", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: ZONA_HORARIA,
});

const soloHora = new Intl.DateTimeFormat("es-MX", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: ZONA_HORARIA,
});

/** "14 dic 2026, 08:15" en hora del centro de México. */
export function formatoFechaHora(momento: string) {
  return fechaHoraLarga.format(new Date(momento));
}

/** "08:15" en hora del centro de México. */
export function formatoSoloHora(momento: string) {
  return soloHora.format(new Date(momento));
}

/** Minutos entre dos marcas de tiempo (hasta ahora si falta el fin). */
export function minutosEntre(inicio: string, fin: string | null, ahora = Date.now()) {
  const hasta = fin ? new Date(fin).getTime() : ahora;
  return Math.max(0, Math.round((hasta - new Date(inicio).getTime()) / 60000));
}

/** 135 → "2 h 15 min". */
export function formatoDuracion(minutos: number) {
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/** Horas a cobrar: se redondea hacia arriba a la media hora. */
export function horasACobrar(minutos: number) {
  return Math.max(0.5, Math.ceil(minutos / 30) / 2);
}

/** Cantidad sin ceros de más: 2 → "2", 2.5 → "2.5". */
export function formatoCantidad(cantidad: number) {
  return new Intl.NumberFormat("es-MX", { maximumFractionDigits: 2 }).format(Number(cantidad));
}

/**
 * Valor de un `<input type="datetime-local">` (hora del centro de México,
 * que ya no cambia de horario) → ISO con zona. null si no es válido.
 */
export function momentoDesdeFormulario(valor: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(valor)) return null;
  const fecha = new Date(`${valor}:00-06:00`);
  return Number.isNaN(fecha.getTime()) ? null : fecha.toISOString();
}

/** Marca de tiempo → valor para un `<input type="datetime-local">`. */
export function momentoParaFormulario(momento: string | Date = new Date()) {
  const partes = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: ZONA_HORARIA,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date(momento))
      .map((parte) => [parte.type, parte.value]),
  );
  return `${partes.year}-${partes.month}-${partes.day}T${partes.hour}:${partes.minute}`;
}

/**
 * Milisegundos actuales. Para componentes de servidor, que se dibujan una
 * vez por petición (con Cache Components, después de leer la sesión).
 */
export function marcaActual() {
  return Date.now();
}
