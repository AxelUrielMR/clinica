import type { Metadata } from "next";
import { Suspense } from "react";
import { InventoryView } from "@/components/inventario/inventory-view";
import { PageHeader } from "@/components/layout/page-header";
import { requerirSesion } from "@/lib/auth";
import { listarProductos } from "@/lib/inventario";
import { estadoStock } from "@/lib/inventario-formato";
import { listarVales } from "@/lib/vales";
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

  let productos, zonas, pendientes;
  try {
    [productos, zonas, pendientes] = await Promise.all([
      listarProductos(),
      listarZonas(),
      // Sin la tabla de pedidos, el inventario se muestra igual
      listarVales({ estado: "pendiente" }).catch(() => []),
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

  // La zona de la cuenta; null = Dirección, que lleva el almacén general y de
  // las áreas solo recibe avisos
  const zona = sesion.direccion ? null : sesion.zona;
  return (
    <InventoryView
      productos={productos.filter((p) => p.zona_slug === zona)}
      alertasAreas={
        sesion.direccion
          ? productos.filter((p) => p.zona_slug !== null && estadoStock(p) !== "ok")
          : []
      }
      zonas={zonas}
      zonaActual={zonas.find((z) => z.slug === zona) ?? null}
      esDireccion={sesion.direccion}
      pedidosPendientes={
        zona ? pendientes.filter((v) => v.zona_slug === zona).length : pendientes.length
      }
    />
  );
}
