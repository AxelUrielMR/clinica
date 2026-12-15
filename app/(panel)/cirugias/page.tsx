import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { ButtonLink } from "@/components/ui/button";
import { CARD } from "@/components/ui/estilos";
import { requerirSesion } from "@/lib/auth";
import { listarCirugias } from "@/lib/cuentas";
import { TablaCirugias } from "@/components/cirugias/tabla-cirugias";
import { marcaActual } from "@/lib/cuentas-formato";

export const metadata: Metadata = { title: "Cirugías" };

export default function CirugiasPage() {
  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: "Inicio", href: "/" }, { label: "Cirugías" }]}
        title="Cirugías"
        actions={
          <Suspense fallback={null}>
            <BotonProgramar />
          </Suspense>
        }
      />
      <Suspense
        fallback={<p className="text-body-md text-on-surface-variant">Cargando cirugías…</p>}
      >
        <ListaCirugias />
      </Suspense>
    </>
  );
}

async function BotonProgramar() {
  const sesion = await requerirSesion();
  if (!sesion.direccion && sesion.zona !== "quirofano") return null;
  return (
    <ButtonLink href="/cirugias/nueva" icon="add">
      Programar cirugía
    </ButtonLink>
  );
}

async function ListaCirugias() {
  await requerirSesion();
  let cirugias;
  try {
    // Las más recientes; la lupa del topbar busca entre ellas
    cirugias = await listarCirugias({ limite: 1000 });
  } catch (error) {
    return (
      <p role="alert" className={`${CARD} p-6 text-body-md text-error`}>
        No se pudieron cargar las cirugías. {(error as Error).message}
      </p>
    );
  }
  const ahora = marcaActual();

  return <TablaCirugias cirugias={cirugias} ahora={ahora} />;
}
