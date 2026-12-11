import type { BadgeTone } from "@/components/ui/status-badge";

/**
 * Datos de ejemplo del directorio de pacientes. Solo el primer paciente
 * trae expediente completo; los campos de detalle son opcionales.
 */

export type PatientStatus =
  | "en-atencion"
  | "hospitalizado"
  | "en-espera"
  | "alta";

/** Etiqueta y color de cada estado; lo comparten todas las vistas. */
export const PATIENT_STATUS: Record<
  PatientStatus,
  { label: string; tone: BadgeTone }
> = {
  "en-atencion": { label: "En atención", tone: "warning" },
  hospitalizado: { label: "Hospitalizado", tone: "info" },
  "en-espera": { label: "En espera", tone: "neutral" },
  alta: { label: "Alta", tone: "success" },
};

export type HistoryEntry = {
  title: string;
  /** Fecha ISO (AAAA-MM-DD) */
  date: string;
  /** Hora en formato 24 h */
  time: string;
  /** Médico o lugar del evento */
  detail: string;
};

export type Patient = {
  id: string;
  name: string;
  age: number;
  /** `slug` de la zona asignada */
  zoneSlug: string;
  status: PatientStatus;
  physician: string;
  /** Fecha de ingreso ISO (AAAA-MM-DD) */
  admittedOn: string;
  recordNumber?: string;
  sex?: string;
  bloodType?: string;
  history?: HistoryEntry[];
  notes?: string;
};

export const patients: Patient[] = [
  {
    id: "roberto-sanchez-morales",
    name: "Roberto Sánchez Morales",
    age: 54,
    zoneSlug: "quirofano",
    status: "en-atencion",
    physician: "Dr. Alejandro Vega",
    admittedOn: "2026-12-03",
    recordNumber: "EXP-2026-0842",
    sex: "Masculino",
    bloodType: "O+",
    history: [
      {
        title: "Ingreso a Quirófano",
        date: "2026-12-03",
        time: "14:30",
        detail: "Dr. Alejandro Vega",
      },
      {
        title: "Valoración preoperatoria",
        date: "2026-12-03",
        time: "11:15",
        detail: "Consultorio",
      },
    ],
    notes:
      "Paciente sin alergias conocidas. Ayuno completo de 8 horas confirmado. Signos vitales estables previo a procedimiento laparoscópico.",
  },
  {
    id: "carmen-flores-delgado",
    name: "Carmen Flores Delgado",
    age: 68,
    zoneSlug: "hospitalizacion",
    status: "hospitalizado",
    physician: "Dr. Carlos Ramírez",
    admittedOn: "2026-12-01",
  },
  {
    id: "luis-fernando-herrera",
    name: "Luis Fernando Herrera",
    age: 29,
    zoneSlug: "sala-de-curaciones",
    status: "en-espera",
    physician: "Dra. Patricia Nava",
    admittedOn: "2026-12-03",
  },
  {
    id: "ana-paula-mendoza",
    name: "Ana Paula Mendoza",
    age: 41,
    zoneSlug: "consultorio",
    status: "alta",
    physician: "Dr. Carlos Ramírez",
    admittedOn: "2026-12-02",
  },
];

/** "2026-12-03" → "03/12/2026" (sin pasar por Date para evitar husos). */
export function formatDate(iso: string) {
  const [year, month, day] = iso.split("-");
  return `${day}/${month}/${year}`;
}
