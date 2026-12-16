import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { ButtonLink } from "@/components/ui/button";
import { CARD } from "@/components/ui/estilos";
import { ZoneList } from "@/components/zonas/zone-list";
import { requerirSesion } from "@/lib/auth";
import { listarZonas } from "@/lib/zonas";

export const metadata: Metadata = { title: "Zonas" };

export default function ZonasPage() {
  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: "Inicio", href: "/" }, { label: "Zonas" }]}
        title="Zonas de la clínica"
        actions={
          <ButtonLink href="/configuracion?tab=zonas" variant="secondary" icon="tune">
            Administrar zonas
          </ButtonLink>
        }
      />
      <Suspense
        fallback={<p className="text-body-md text-on-surface-variant">Cargando zonas…</p>}
      >
        <Zonas />
      </Suspense>
    </>
  );
}

async function Zonas() {
  await requerirSesion();
  let zonas;
  try {
    zonas = await listarZonas();
  } catch (error) {
    return (
      <p role="alert" className={`${CARD} p-6 text-body-md text-error`}>
        No se pudieron cargar las zonas. {(error as Error).message}
      </p>
    );
  }
  if (zonas.length === 0) {
    return (
      <p className={`${CARD} p-6 text-body-md text-on-surface-variant`}>
        Todavía no hay zonas. Agrégalas en Configuración → Zonas.
      </p>
    );
  }
  return <ZoneList zonas={zonas} />;
}
