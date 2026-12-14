import type { BadgeTone } from "@/components/ui/status-badge";

/** Los valores del enum `public.estado_paciente`. */
export type EstadoPaciente = "en-atencion" | "hospitalizado" | "en-espera" | "alta";

/** Etiqueta y color de cada estado; lo comparten todas las vistas. */
export const ESTADO_PACIENTE: Record<EstadoPaciente, { label: string; tone: BadgeTone }> = {
  "en-atencion": { label: "En atención", tone: "warning" },
  hospitalizado: { label: "Hospitalizado", tone: "info" },
  "en-espera": { label: "En espera", tone: "neutral" },
  alta: { label: "Alta", tone: "success" },
};

export const SEXOS = ["Femenino", "Masculino"] as const;

export const TIPOS_SANGRE = ["O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-"] as const;

export type Paciente = {
  id: number;
  zona_slug: string;
  nombre: string;
  edad: number;
  /** '' = sin capturar */
  sexo: string;
  tipo_sangre: string;
  expediente: string;
  medico: string;
  estado: EstadoPaciente;
  /** YYYY-MM-DD */
  ingreso: string;
  /** HH:MM:SS, hora del centro de México */
  hora_ingreso: string;
  notas: string;
};

/** "2026-12-03" → "03/12/2026" (sin pasar por Date para evitar husos). */
export function formatoFechaCorta(iso: string) {
  const [anio, mes, dia] = iso.split("-");
  return `${dia}/${mes}/${anio}`;
}
