import type { Metadata } from "next";
import { Suspense } from "react";
import { SettingsTabs } from "@/components/configuracion/settings-tabs";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { CARD } from "@/components/ui/estilos";
import { requerirSesion } from "@/lib/auth";
import { listarPerfiles } from "@/lib/perfiles";
import { listarZonas } from "@/lib/zonas";

export const metadata: Metadata = { title: "Configuración" };

export default function ConfiguracionPage() {
  return (
    <>
      <PageHeader
        breadcrumbs={[
          { label: "Inicio", href: "/" },
          { label: "Configuración" },
        ]}
        title="Configuración del sistema"
        actions={<Button icon="person_add">Invitar usuario</Button>}
      />
      {/* Lee la sesión y la base de datos: va dentro de Suspense */}
      <Suspense
        fallback={<p className="text-body-md text-on-surface-variant">Cargando cuentas…</p>}
      >
        <Configuracion />
      </Suspense>
    </>
  );
}

async function Configuracion() {
  const sesion = await requerirSesion();

  let perfiles, zonas;
  try {
    [perfiles, zonas] = await Promise.all([listarPerfiles(), listarZonas()]);
  } catch (error) {
    return (
      <p role="alert" className={`${CARD} p-6 text-body-md text-error`}>
        No se pudieron cargar las cuentas. {(error as Error).message}
      </p>
    );
  }

  return (
    <SettingsTabs
      perfiles={perfiles}
      zonas={zonas}
      sesionId={sesion.id}
      editable={sesion.direccion}
    />
  );
}
