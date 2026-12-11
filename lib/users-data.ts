/** Datos de ejemplo de los usuarios del sistema. */

export type UserRole = "Admin" | "Médico" | "Enfermero" | "Recepción";

export type SystemUser = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  /** `slug` de la zona asignada; null = todas las zonas */
  zoneSlug: string | null;
  active: boolean;
};

export const systemUsers: SystemUser[] = [
  {
    id: "v.mendoza",
    name: "Dra. Valeria Mendoza",
    email: "v.mendoza@clinicaangeles.mx",
    role: "Admin",
    zoneSlug: null,
    active: true,
  },
  {
    id: "a.vega",
    name: "Dr. Alejandro Vega",
    email: "a.vega@clinicaangeles.mx",
    role: "Médico",
    zoneSlug: "quirofano",
    active: true,
  },
  {
    id: "s.hernandez",
    name: "Enf. Sofía Hernández",
    email: "s.hernandez@clinicaangeles.mx",
    role: "Enfermero",
    zoneSlug: "sala-de-curaciones",
    active: true,
  },
  {
    id: "a.morales",
    name: "Andrea Morales",
    email: "a.morales@clinicaangeles.mx",
    role: "Recepción",
    zoneSlug: "consultorio",
    active: false,
  },
];
