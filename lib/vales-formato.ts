import type { BadgeTone } from "@/components/ui/status-badge";

/** Etiqueta y color de cada estado de `public.estado_vale`. */
export const ESTADO_VALE = {
  pendiente: { label: "Pendiente", tone: "warning" },
  autorizado: { label: "Autorizado", tone: "success" },
  rechazado: { label: "Rechazado", tone: "error" },
} as const satisfies Record<string, { label: string; tone: BadgeTone }>;

const ZONA_HORARIA = "America/Mexico_City";

const fechaLarga = new Intl.DateTimeFormat("es-MX", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const fechaHora = new Intl.DateTimeFormat("es-MX", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: ZONA_HORARIA,
});

/** "2026-12-11" → "11 dic 2026". La fecha no lleva zona horaria. */
export function formatoFecha(fecha: string) {
  return fechaLarga.format(new Date(`${fecha}T00:00:00Z`));
}

/** "14:05:00" → "14:05". */
export function formatoHora(hora: string) {
  return hora.slice(0, 5);
}

/** Marca de tiempo de la base de datos, en hora del centro de México. */
export function formatoMomento(momento: string) {
  return fechaHora.format(new Date(momento));
}

/** Fecha (YYYY-MM-DD) y hora (HH:MM) actuales en el centro de México. */
export function ahoraEnMexico() {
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
      .formatToParts(new Date())
      .map((parte) => [parte.type, parte.value]),
  );
  return {
    fecha: `${partes.year}-${partes.month}-${partes.day}`,
    hora: `${partes.hour}:${partes.minute}`,
  };
}
