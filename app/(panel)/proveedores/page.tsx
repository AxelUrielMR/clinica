import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { SupplierComparison } from "@/components/proveedores/supplier-comparison";
import { Button } from "@/components/ui/button";
import { quotedProducts } from "@/lib/suppliers-data";

export const metadata: Metadata = { title: "Proveedores" };

export default function ProveedoresPage() {
  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: "Inicio", href: "/" }, { label: "Proveedores" }]}
        title="Comparativa de proveedores"
        actions={<Button icon="add">Nuevo proveedor</Button>}
      />
      <SupplierComparison products={quotedProducts} />
    </>
  );
}
