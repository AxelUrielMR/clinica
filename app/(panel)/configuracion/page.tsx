import type { Metadata } from "next";
import { SettingsTabs } from "@/components/configuracion/settings-tabs";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { requerirSesion } from "@/lib/auth";
import { listarPerfiles } from "@/lib/perfiles";
import { listarZonas } from "@/lib/zonas";

export const metadata: Metadata = { title: "Configuración" };

export default async function ConfiguracionPage() {
  const sesion = await requerirSesion();
  const [perfiles, zonas] = await Promise.all([listarPerfiles(), listarZonas()]);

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
      <SettingsTabs
        perfiles={perfiles}
        zonas={zonas}
        sesionId={sesion.id}
        editable={sesion.direccion}
      />
    </>
  );
}
