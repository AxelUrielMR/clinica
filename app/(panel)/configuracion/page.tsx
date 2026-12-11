import type { Metadata } from "next";
import { SettingsTabs } from "@/components/configuracion/settings-tabs";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { zones } from "@/lib/dashboard-data";
import { systemUsers } from "@/lib/users-data";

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
      <SettingsTabs users={systemUsers} zones={zones} />
    </>
  );
}
