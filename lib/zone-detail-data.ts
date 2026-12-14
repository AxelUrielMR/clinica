/**
 * Datos de ejemplo del detalle de cada zona, por `slug`.
 * Por ahora solo Quirófano tiene información; el resto se muestra vacío.
 */

import type { EstadoPaciente } from "./pacientes-formato";

export type AssignedPatient = {
  name: string;
  age: number;
  procedure: string;
  physician: string;
  status: EstadoPaciente;
};

export type ConsumedItem = {
  item: string;
  /** Hora en formato 24 h, p. ej. "15:40" */
  time: string;
  quantity: number;
  unit: string;
  /** El insumo está en stock crítico */
  critical?: boolean;
};

export type StaffMember = {
  name: string;
  role: string;
};

export type ZoneDetail = {
  patients: AssignedPatient[];
  consumedToday: ConsumedItem[];
  staff: StaffMember[];
};

const EMPTY: ZoneDetail = { patients: [], consumedToday: [], staff: [] };

const details: Record<string, ZoneDetail> = {
  quirofano: {
    patients: [
      {
        name: "Roberto Sánchez Morales",
        age: 54,
        procedure: "Colecistectomía laparoscópica",
        physician: "Dr. Alejandro Vega",
        status: "en-atencion",
      },
      {
        name: "Elena Domínguez Cruz",
        age: 39,
        procedure: "Artroscopia de rodilla derecha",
        physician: "Dra. Patricia Nava",
        status: "en-atencion",
      },
      {
        name: "Miguel Ángel Ortiz",
        age: 62,
        procedure: "Hernioplastia inguinal",
        physician: "Dr. Alejandro Vega",
        status: "en-espera",
      },
    ],
    consumedToday: [
      {
        item: "Guantes estériles N.º 7.5",
        time: "15:40",
        quantity: 4,
        unit: "pares",
        critical: true,
      },
      {
        item: "Sutura Vicryl 2-0",
        time: "14:55",
        quantity: 3,
        unit: "sobres",
      },
      {
        item: "Bata quirúrgica desechable estéril",
        time: "14:20",
        quantity: 5,
        unit: "piezas",
      },
    ],
    staff: [
      {
        name: "Dr. Alejandro Vega",
        role: "Cirujano general · Jefe de zona",
      },
      {
        name: "Dra. Patricia Nava",
        role: "Traumatología y ortopedia",
      },
      {
        name: "Enf. Laura Guzmán",
        role: "Enfermera instrumentista",
      },
    ],
  },
};

export function getZoneDetail(slug: string): ZoneDetail {
  return details[slug] ?? EMPTY;
}

/** "Dra. Patricia Nava" → "PN" (ignora el título profesional). */
export function initials(name: string) {
  return name
    .split(" ")
    .filter((word) => !word.endsWith("."))
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
}
