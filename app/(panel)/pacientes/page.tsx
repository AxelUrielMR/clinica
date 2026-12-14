import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { PatientDirectory } from "@/components/pacientes/patient-directory";
import { ButtonLink } from "@/components/ui/button";
import { requerirSesion } from "@/lib/auth";
import { listarPacientes } from "@/lib/pacientes";
import { getVista } from "@/lib/vista";
import { listarZonas } from "@/lib/zonas";

export const metadata: Metadata = { title: "Pacientes" };

type Props = { searchParams: Promise<{ paciente?: string }> };

const CARD =
  "rounded-lg border border-outline-variant/60 bg-surface-container-lowest shadow-sm";

export default function PacientesPage({ searchParams }: Props) {
  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: "Inicio", href: "/" }, { label: "Pacientes" }]}
        title="Directorio de pacientes"
        actions={
          <ButtonLink href="/pacientes/nuevo" icon="person_add">
            Registrar paciente
          </ButtonLink>
        }
      />
      <Suspense
        fallback={<p className="text-body-md text-on-surface-variant">Cargando pacientes…</p>}
      >
        <Directorio searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Directorio({ searchParams }: Props) {
  const sesion = await requerirSesion();
  const { paciente } = await searchParams;

  let pacientes, zonas, vista;
  try {
    [pacientes, zonas, vista] = await Promise.all([listarPacientes(), listarZonas(), getVista()]);
  } catch (error) {
    return (
      <p role="alert" className={`${CARD} p-6 text-body-md text-error`}>
        No se pudieron cargar los pacientes. {(error as Error).message}
      </p>
    );
  }

  return (
    <PatientDirectory
      // Dirección viendo una zona: solo los de esa zona, sin filtros
      pacientes={vista ? pacientes.filter((p) => p.zona_slug === vista) : pacientes}
      zonas={zonas}
      zonaFija={!sesion.direccion || vista !== null}
      seleccionadoInicial={paciente ? Number(paciente) : undefined}
    />
  );
}
