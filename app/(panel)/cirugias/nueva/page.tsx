import type { Metadata } from "next";
import { Suspense } from "react";
import { CirugiaForm } from "@/components/cirugias/cirugia-form";
import { PageHeader } from "@/components/layout/page-header";
import { CARD } from "@/components/ui/estilos";
import { requerirSesion } from "@/lib/auth";
import { listarPacientes } from "@/lib/pacientes";
import { ahoraEnMexico } from "@/lib/vales-formato";

export const metadata: Metadata = { title: "Programar cirugía" };

type Props = { searchParams: Promise<{ paciente?: string }> };

export default function NuevaCirugiaPage({ searchParams }: Props) {
  return (
    <>
      <PageHeader
        breadcrumbs={[
          { label: "Inicio", href: "/" },
          { label: "Cirugías", href: "/cirugias" },
          { label: "Programar cirugía" },
        ]}
        title="Programar cirugía"
      />
      <Suspense fallback={<p className="text-body-md text-on-surface-variant">Cargando…</p>}>
        <Formulario searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Formulario({ searchParams }: Props) {
  const sesion = await requerirSesion();
  if (!sesion.direccion && sesion.zona !== "quirofano") {
    return (
      <p className={`${CARD} p-6 text-body-md text-on-surface-variant`}>
        Solo Quirófano o Dirección pueden programar cirugías. Traslada al paciente a
        Quirófano para que lo programen ahí.
      </p>
    );
  }
  const { paciente } = await searchParams;

  let pacientes;
  try {
    pacientes = await listarPacientes({ zonaActual: sesion.zona });
  } catch (error) {
    return (
      <p role="alert" className="text-body-md text-error">
        No se pudieron cargar los pacientes. {(error as Error).message}
      </p>
    );
  }

  return (
    <CirugiaForm
      pacientes={pacientes
        .filter((p) => p.estado !== "alta")
        .map(({ id, nombre, edad, expediente }) => ({ id, nombre, edad, expediente }))}
      pacienteInicial={paciente && /^\d+$/.test(paciente) ? Number(paciente) : undefined}
      hoy={ahoraEnMexico().fecha}
    />
  );
}
