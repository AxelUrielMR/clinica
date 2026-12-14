import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { PatientForm } from "@/components/pacientes/patient-form";
import { requerirSesion } from "@/lib/auth";
import { listarZonas } from "@/lib/zonas";
import { ahoraEnMexico } from "@/lib/vales-formato";
import { getVista } from "@/lib/vista";

export const metadata: Metadata = { title: "Registrar paciente" };

export default function NuevoPacientePage() {
  return (
    <>
      <PageHeader
        breadcrumbs={[
          { label: "Inicio", href: "/" },
          { label: "Pacientes", href: "/pacientes" },
          { label: "Registrar paciente" },
        ]}
        title="Registrar paciente"
      />
      <Suspense
        fallback={<p className="text-body-md text-on-surface-variant">Cargando formulario…</p>}
      >
        <Formulario />
      </Suspense>
    </>
  );
}

async function Formulario() {
  const sesion = await requerirSesion();

  let zonas, vista;
  try {
    [zonas, vista] = await Promise.all([listarZonas(), getVista()]);
  } catch (error) {
    return (
      <p role="alert" className="text-body-md text-error">
        No se pudieron cargar las zonas. {(error as Error).message}
      </p>
    );
  }

  // Una cuenta de zona registra en la suya; Dirección elige.
  const zonaFija = !sesion.direccion;
  return (
    <PatientForm
      zonas={zonaFija ? zonas.filter((z) => z.slug === sesion.zona) : zonas}
      zonaFija={zonaFija}
      // Dirección viendo una zona: esa zona ya elegida
      zonaInicial={vista ?? undefined}
      hoy={ahoraEnMexico().fecha}
      hora={ahoraEnMexico().hora}
    />
  );
}
