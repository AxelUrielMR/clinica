import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { ButtonLink } from "@/components/ui/button";
import { ZoneList } from "@/components/zonas/zone-list";
import { zones } from "@/lib/dashboard-data";

export const metadata: Metadata = { title: "Zonas" };

export default function ZonasPage() {
  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: "Inicio", href: "/" }, { label: "Zonas" }]}
        title="Zonas de la clínica"
        actions={
          <ButtonLink href="/configuracion" variant="secondary" icon="tune">
            Administrar zonas
          </ButtonLink>
        }
      />
      <ZoneList zones={zones} />
    </>
  );
}
