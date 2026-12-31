import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { PatientForm } from "@/components/pacientes/patient-form";
import { requerirSesion, yaSeTraslado } from "@/lib/auth";
import { leerPaciente } from "@/lib/pacientes";
import { listarZonas } from "@/lib/zonas";
import { ahoraEnMexico } from "@/lib/vales-formato";

export const metadata: Metadata = { title: "Editar paciente" };

type Props = { params: Promise<{ id: string }> };

export default function EditarPacientePage({ params }: Props) {
  return (
    <>
      <PageHeader
        breadcrumbs={[
          { label: "Inicio", href: "/" },
          { label: "Pacientes", href: "/pacientes" },
          { label: "Editar paciente" },
        ]}
        title="Editar paciente"
      />
      <Suspense
        fallback={<p className="text-body-md text-on-surface-variant">Cargando paciente…</p>}
      >
        <Formulario params={params} />
      </Suspense>
    </>
  );
}

async function Formulario({ params }: Props) {
  const sesion = await requerirSesion();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();

  let paciente, zonas;
  try {
    [paciente, zonas] = await Promise.all([leerPaciente(id), listarZonas()]);
  } catch (error) {
    return (
      <p role="alert" className="text-body-md text-error">
        No se pudo cargar el paciente. {(error as Error).message}
      </p>
    );
  }
  // RLS: tampoco existe si nunca estuvo en la zona. Si ya se trasladó, lo
  // edita la zona donde está.
  if (!paciente || yaSeTraslado(sesion, paciente)) notFound();

  // Una cuenta de zona no puede moverlo a otra; Dirección sí.
  const zonaFija = !sesion.direccion;
  return (
    <PatientForm
      paciente={paciente}
      zonas={zonaFija ? zonas.filter((z) => z.slug === paciente.zona_slug) : zonas}
      zonaFija={zonaFija}
      hoy={ahoraEnMexico().fecha}
      hora={ahoraEnMexico().hora}
    />
  );
}
