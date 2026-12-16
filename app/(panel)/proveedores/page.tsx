import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { ProveedoresView } from "@/components/proveedores/proveedores-view";
import { CARD } from "@/components/ui/estilos";
import { requerirSesion } from "@/lib/auth";
import { listarProductos } from "@/lib/inventario";
import { listarCotizaciones, listarProveedores } from "@/lib/proveedores";
import { ahoraEnMexico } from "@/lib/vales-formato";

export const metadata: Metadata = { title: "Proveedores" };

export default function ProveedoresPage() {
  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: "Inicio", href: "/" }, { label: "Proveedores" }]}
        title="Proveedores y cotizaciones"
      />
      <Suspense
        fallback={<p className="text-body-md text-on-surface-variant">Cargando proveedores…</p>}
      >
        <Proveedores />
      </Suspense>
    </>
  );
}

async function Proveedores() {
  const sesion = await requerirSesion();
  if (!sesion.direccion) notFound();

  let proveedores, cotizaciones, productos;
  try {
    [proveedores, cotizaciones, productos] = await Promise.all([
      listarProveedores(),
      listarCotizaciones(),
      // Solo para autocompletar: sin inventario, la pantalla funciona igual
      listarProductos().catch(() => []),
    ]);
  } catch (error) {
    return (
      <p role="alert" className={`${CARD} p-6 text-body-md text-error`}>
        No se pudieron cargar los proveedores. {(error as Error).message}
      </p>
    );
  }

  return (
    <ProveedoresView
      proveedores={proveedores}
      cotizaciones={cotizaciones}
      sugerencias={[...new Set(productos.map((p) => p.nombre))]}
      hoy={ahoraEnMexico().fecha}
    />
  );
}
