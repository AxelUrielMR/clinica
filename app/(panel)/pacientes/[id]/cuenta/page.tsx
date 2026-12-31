import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BotonImprimir } from "@/components/cuentas/boton-imprimir";
import { PendientesCuenta } from "@/components/cuentas/pendientes-cuenta";
import { TablaCuenta, Totales } from "@/components/cuentas/tabla-cuenta";
import { PageHeader } from "@/components/layout/page-header";
import { ButtonLink } from "@/components/ui/button";
import { CARD } from "@/components/ui/estilos";
import { requerirSesion, yaSeTraslado } from "@/lib/auth";
import { estanciasPorCobrar, insumosSinCargar, leerMovimientos } from "@/lib/cuentas";
import { calcularCuenta, dinero, formatoFechaHora, marcaActual } from "@/lib/cuentas-formato";
import { leerPaciente } from "@/lib/pacientes";
import { formatoFechaCorta } from "@/lib/pacientes-formato";
import { formatoHora } from "@/lib/vales-formato";
import { listarZonas } from "@/lib/zonas";
import logo from "@/media/logo.jpeg";

export const metadata: Metadata = { title: "Cuenta del paciente" };

type Props = { params: Promise<{ id: string }> };

export default function CuentaPage({ params }: Props) {
  return (
    <Suspense fallback={<p className="text-body-md text-on-surface-variant">Cargando cuenta…</p>}>
      <CuentaPaciente params={params} />
    </Suspense>
  );
}

async function CuentaPaciente({ params }: Props) {
  const sesion = await requerirSesion();
  const { id: idTexto } = await params;
  const id = Number(idTexto);
  if (!/^\d+$/.test(idTexto) || !Number.isSafeInteger(id)) notFound();

  let datos, sinCargar;
  try {
    datos = await Promise.all([
      leerPaciente(id),
      leerMovimientos(id),
      listarZonas(),
      estanciasPorCobrar(id),
    ]);
    sinCargar = await insumosSinCargar(id, datos[1].cargos);
  } catch (error) {
    return (
      <p role="alert" className={`${CARD} p-6 text-body-md text-error`}>
        No se pudo cargar la cuenta. {(error as Error).message}
      </p>
    );
  }
  const [paciente, { estancias, cargos }, zonas, porCobrar] = datos;
  if (!paciente) notFound();

  const ahora = marcaActual();
  const nombresZona = Object.fromEntries(zonas.map((z) => [z.slug, z.nombre]));
  const cuenta = calcularCuenta(estancias, cargos);
  const final = paciente.estado === "alta";
  // Una zona anterior solo ve lo suyo: no es la cuenta completa
  const trasladado = yaSeTraslado(sesion, paciente);
  const titulo = trasladado
    ? `Consumo en ${sesion.zona ? (nombresZona[sesion.zona] ?? sesion.zona) : "la zona"}`
    : final
      ? "Cuenta final"
      : "Cuenta preliminar";

  return (
    <>
      <div className="print:hidden">
        <PageHeader
          breadcrumbs={[
            { label: "Inicio", href: "/" },
            { label: "Pacientes", href: "/pacientes" },
            { label: paciente.nombre, href: `/pacientes/${id}` },
            { label: trasladado ? "Consumo" : "Cuenta" },
          ]}
          title={titulo}
          actions={
            <>
              <ButtonLink href={`/pacientes/${id}`} variant="secondary" icon="arrow_back">
                Expediente
              </ButtonLink>
              <BotonImprimir />
            </>
          }
        />
      </div>

      <PendientesCuenta
        pacienteId={id}
        conAlta={final}
        esDireccion={sesion.direccion}
        estancias={porCobrar}
        sinCargar={trasladado ? [] : sinCargar}
        nombresZona={nombresZona}
      />

      <article className="flex flex-col gap-5">
        <header className={`${CARD} flex flex-wrap items-start justify-between gap-4 p-5 print:border-0 print:p-0 print:shadow-none`}>
          <div className="flex items-center gap-3">
            <Image src={logo} alt="" width={48} height={48} className="h-12 w-12 rounded-full" />
            <div>
              <p className="text-title-md text-primary">ÁNGELES</p>
              <p className="text-label-sm text-on-surface-variant">Centro Médico Quirúrgico</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-title-md text-on-surface">
              {titulo}
            </p>
            <p className="text-body-sm text-on-surface-variant tabular-nums">
              Emitida {formatoFechaHora(new Date(ahora).toISOString())}
            </p>
          </div>
          <dl className="grid w-full grid-cols-2 gap-3 border-t border-outline-variant/40 pt-4 text-body-sm sm:grid-cols-4">
            <div>
              <dt className="text-label-md text-on-surface-variant">Paciente</dt>
              <dd className="text-on-surface">{paciente.nombre}</dd>
            </div>
            <div>
              <dt className="text-label-md text-on-surface-variant">Expediente</dt>
              <dd className="font-mono text-on-surface">{paciente.expediente || "—"}</dd>
            </div>
            <div>
              <dt className="text-label-md text-on-surface-variant">Ingreso</dt>
              <dd className="text-on-surface tabular-nums">
                {formatoFechaCorta(paciente.ingreso)} {formatoHora(paciente.hora_ingreso)}
              </dd>
            </div>
            <div>
              <dt className="text-label-md text-on-surface-variant">Médico a cargo</dt>
              <dd className="text-on-surface">{paciente.medico || "—"}</dd>
            </div>
          </dl>
        </header>

        <TablaCuenta cuenta={cuenta} nombresZona={nombresZona} zonasEditables={null} ahora={ahora} />

        <section className={`${CARD} flex flex-col gap-5 p-5 sm:flex-row sm:justify-between print:shadow-none`}>
          <div className="flex flex-col gap-3">
            <h2 className="text-title-md text-on-surface">Resumen por zona</h2>
            <dl className="grid grid-cols-[auto_auto] gap-x-6 gap-y-1 text-body-sm tabular-nums">
              {cuenta.grupos
                .filter((g) => g.cargos.length > 0)
                .map((g) => (
                  <div key={g.estancia.id} className="contents">
                    <dt className="text-on-surface-variant">
                      {nombresZona[g.estancia.zona_slug] ?? g.estancia.zona_slug}
                    </dt>
                    <dd className="text-right text-on-surface">{dinero.format(g.totales.total)}</dd>
                  </div>
                ))}
            </dl>
            <h2 className="pt-2 text-title-md text-on-surface">Por categoría (sin IVA)</h2>
            <dl className="grid grid-cols-[auto_auto] gap-x-6 gap-y-1 text-body-sm tabular-nums">
              {cuenta.porCategoria.map((fila) => (
                <div key={fila.categoria} className="contents">
                  <dt className="text-on-surface-variant">{fila.categoria}</dt>
                  <dd className="text-right text-on-surface">{dinero.format(fila.subtotal)}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="flex flex-col gap-3 sm:min-w-72">
            <Totales totales={cuenta.totales} />
            <p className="text-body-sm text-on-surface-variant">
              IVA del 16 % solo sobre material y los servicios marcados con IVA. Los
              medicamentos van sin IVA.
            </p>
          </div>
        </section>
        {cargos.length === 0 ? (
          <p className="text-body-md text-on-surface-variant">Todavía no hay cargos.</p>
        ) : null}
      </article>
    </>
  );
}
