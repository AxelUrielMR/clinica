import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CirugiaForm } from "@/components/cirugias/cirugia-form";
import { PageHeader } from "@/components/layout/page-header";
import { requerirSesion } from "@/lib/auth";
import { leerCirugia } from "@/lib/cuentas";
import { ahoraEnMexico } from "@/lib/vales-formato";

export const metadata: Metadata = { title: "Editar cirugía" };

type Props = { params: Promise<{ id: string }> };

export default function EditarCirugiaPage({ params }: Props) {
  return (
    <>
      <PageHeader
        breadcrumbs={[
          { label: "Inicio", href: "/" },
          { label: "Cirugías", href: "/cirugias" },
          { label: "Editar cirugía" },
        ]}
        title="Editar cirugía"
      />
      <Suspense fallback={<p className="text-body-md text-on-surface-variant">Cargando…</p>}>
        <Formulario params={params} />
      </Suspense>
    </>
  );
}

async function Formulario({ params }: Props) {
  await requerirSesion();
  const { id: idTexto } = await params;
  const id = Number(idTexto);
  if (!/^\d+$/.test(idTexto) || !Number.isSafeInteger(id)) notFound();

  let cirugia;
  try {
    cirugia = await leerCirugia(id);
  } catch (error) {
    return (
      <p role="alert" className="text-body-md text-error">
        No se pudo cargar la cirugía. {(error as Error).message}
      </p>
    );
  }
  if (!cirugia) notFound();

  return <CirugiaForm cirugia={cirugia} pacientes={[]} hoy={ahoraEnMexico().fecha} />;
}
