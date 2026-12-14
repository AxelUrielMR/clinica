import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { ValeForm } from "@/components/vales/vale-form";
import { requerirSesion } from "@/lib/auth";
import { nombresInsumos } from "@/lib/inventario";
import { zonasParaVale } from "@/lib/vales";
import { ahoraEnMexico } from "@/lib/vales-formato";
import { getVista } from "@/lib/vista";

export const metadata: Metadata = { title: "Nuevo vale de insumos" };

type Props = { searchParams: Promise<{ zona?: string }> };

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

  let zonas, insumos, vista;
  try {
    [zonas, insumos, vista] = await Promise.all([zonasParaVale(), nombresInsumos(), getVista()]);
  } catch (error) {
    return (
      <p role="alert" className="text-body-md text-error">
        No se pudo cargar el formulario. {(error as Error).message}
      </p>
    );
  }

  // Una cuenta de zona solo pide para la suya; Dirección elige (de inicio,
  // la de la URL o la que está viendo).
  const zonaFija = !sesion.direccion;
  const pedida = zonaPedida ?? vista;
  const zonaInicial = zonaFija
    ? (sesion.zona ?? "")
    : zonas.some((z) => z.slug === pedida)
      ? pedida!
      : "";
  const { fecha, hora } = ahoraEnMexico();

  return (
    <ValeForm
      zonas={zonaFija ? zonas.filter((z) => z.slug === zonaInicial) : zonas}
      zonaInicial={zonaInicial}
      zonaFija={zonaFija}
      fecha={fecha}
      hora={hora}
      insumos={insumos}
    />
  );
}
