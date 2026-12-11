import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { PatientDirectory } from "@/components/pacientes/patient-directory";
import { Button } from "@/components/ui/button";
import { zones } from "@/lib/dashboard-data";
import { patients } from "@/lib/patients-data";

export const metadata: Metadata = { title: "Pacientes" };

export default function PacientesPage() {
  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: "Inicio", href: "/" }, { label: "Pacientes" }]}
        title="Directorio de pacientes"
        actions={<Button icon="person_add">Registrar paciente</Button>}
      />
      <PatientDirectory patients={patients} zones={zones} />
    </>
  );
}
