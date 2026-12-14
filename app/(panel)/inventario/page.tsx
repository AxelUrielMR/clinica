import type { Metadata } from "next";
import { Suspense } from "react";
import { InventoryView } from "@/components/inventario/inventory-view";
import { PageHeader } from "@/components/layout/page-header";
import { requerirSesion } from "@/lib/auth";
import { listarProductos } from "@/lib/inventario";
import { getVista } from "@/lib/vista";
import { listarZonas } from "@/lib/zonas";

export const metadata: Metadata = { title: "Inventario" };

const CARD =
  "rounded-lg border border-outline-variant/60 bg-surface-container-lowest shadow-sm";

export default function InventarioPage() {
  return (
    <Suspense
      fallback={
        <>
          <PageHeader
            breadcrumbs={[{ label: "Inicio", href: "/" }, { label: "Inventario" }]}
            title="Inventario de insumos"
          />
          <p className="text-body-md text-on-surface-variant">Cargando inventario…</p>
        </>
      }
    >
      <Inventario />
    </Suspense>
  );
}

async function Inventario() {
  const sesion = await requerirSesion();

  let productos, zonas, vista;
  try {
    [productos, zonas, vista] = await Promise.all([
      listarProductos(),
      listarZonas(),
      getVista(),
    ]);
  } catch (error) {
    return (
      <>
        <PageHeader
          breadcrumbs={[{ label: "Inicio", href: "/" }, { label: "Inventario" }]}
          title="Inventario de insumos"
        />
        <p role="alert" className={`${CARD} p-6 text-body-md text-error`}>
          No se pudo cargar el inventario. {(error as Error).message}
        </p>
      </>
    );
  }

  // La zona de la cuenta, o la que Dirección está viendo
  const zona = sesion.direccion ? vista : sesion.zona;
  return (
    <InventoryView
      productos={zona ? productos.filter((p) => p.zona_slug === zona) : productos}
      zonas={zonas}
      zonaActual={zonas.find((z) => z.slug === zona) ?? null}
      zonaFija={!sesion.direccion}
    />
  );
}
