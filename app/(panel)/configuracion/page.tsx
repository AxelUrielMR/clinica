import type { Metadata } from "next";
import { Suspense } from "react";
import { SettingsTabs } from "@/components/configuracion/settings-tabs";
import { PageHeader } from "@/components/layout/page-header";
import { CARD } from "@/components/ui/estilos";
import { requerirSesion } from "@/lib/auth";
import { listarPerfiles } from "@/lib/perfiles";
import { listarZonas } from "@/lib/zonas";

export const metadata: Metadata = { title: "Configuración" };

type Props = { searchParams: Promise<{ tab?: string }> };

export default function ConfiguracionPage({ searchParams }: Props) {
  return (
    <>
      <PageHeader
        breadcrumbs={[
          { label: "Inicio", href: "/" },
          { label: "Configuración" },
        ]}
        title="Configuración del sistema"
      />
      {/* Lee la sesión y la base de datos: va dentro de Suspense */}
      <Suspense
        fallback={<p className="text-body-md text-on-surface-variant">Cargando configuración…</p>}
      >
        <Configuracion searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Configuracion({ searchParams }: Props) {
  const sesion = await requerirSesion();
  const { tab } = await searchParams;

  let perfiles, zonas;
  try {
    [perfiles, zonas] = await Promise.all([listarPerfiles(), listarZonas()]);
  } catch (error) {
    return (
      <p role="alert" className={`${CARD} p-6 text-body-md text-error`}>
        No se pudo cargar la configuración. {(error as Error).message}
      </p>
    );
  }

  return (
    <SettingsTabs
      perfiles={perfiles}
      zonas={zonas}
      sesionId={sesion.id}
      editable={sesion.direccion}
      tabInicial={tab === "zonas" ? "zonas" : "usuarios"}
    />
  );
}
