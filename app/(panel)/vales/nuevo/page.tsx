import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { ValeForm } from "@/components/vales/vale-form";
import { requerirSesion } from "@/lib/auth";
import { inventory } from "@/lib/inventory-data";
import { zonasParaVale } from "@/lib/vales";
import { ahoraEnMexico } from "@/lib/vales-formato";

export const metadata: Metadata = { title: "Nuevo vale de insumos" };

type Props = { searchParams: Promise<{ zona?: string }> };

/** Nombres del inventario, sin repetir, para sugerir en el formulario. */
const INSUMOS = [...new Set(inventory.map((item) => item.name))].sort((a, b) =>
  a.localeCompare(b, "es"),
);

export default function NuevoValePage({ searchParams }: Props) {
  return (
    <>
      <PageHeader
        breadcrumbs={[
          { label: "Inicio", href: "/" },
          { label: "Vales de insumos", href: "/vales" },
          { label: "Nuevo vale" },
        ]}
        title="Nuevo vale de insumos"
      />
      <Suspense
        fallback={<p className="text-body-md text-on-surface-variant">Cargando formulario…</p>}
      >
        <Formulario searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Formulario({ searchParams }: Props) {
  const sesion = await requerirSesion();
  const { zona: zonaPedida } = await searchParams;

  let zonas;
  try {
    zonas = await zonasParaVale();
  } catch (error) {
    return (
      <p role="alert" className="text-body-md text-error">
        No se pudieron cargar las zonas. {(error as Error).message}
      </p>
    );
  }

  // Una cuenta de zona solo pide para la suya; Dirección elige.
  const zonaFija = !sesion.direccion;
  const zonaInicial = zonaFija
    ? (sesion.zona ?? "")
    : zonas.some((z) => z.slug === zonaPedida)
      ? zonaPedida!
      : "";
  const { fecha, hora } = ahoraEnMexico();

  return (
    <ValeForm
      zonas={zonaFija ? zonas.filter((z) => z.slug === zonaInicial) : zonas}
      zonaInicial={zonaInicial}
      zonaFija={zonaFija}
      fecha={fecha}
      hora={hora}
      insumos={INSUMOS}
    />
  );
}
