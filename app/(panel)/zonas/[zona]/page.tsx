import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { ButtonLink } from "@/components/ui/button";
import { CARD } from "@/components/ui/estilos";
import { StatusBadge } from "@/components/ui/status-badge";
import { Tabuladores } from "@/components/zonas/tabuladores";
import { ZoneCosts } from "@/components/zonas/zone-costs";
import { QUIROFANO } from "@/lib/acceso";
import { puedeVerZona, requerirSesion } from "@/lib/auth";
import {
  cargosDeZonaDesde,
  listarCirugias,
  listarTarifas,
  pacientesEnZona,
} from "@/lib/cuentas";
import {
  ESTADO_CIRUGIA,
  dinero,
  formatoCantidad,
  formatoDuracion,
  formatoFechaHora,
  formatoSoloHora,
  minutosEntre,
  marcaActual,
} from "@/lib/cuentas-formato";
import { ESTADO_PACIENTE } from "@/lib/pacientes-formato";
import { ahoraEnMexico, formatoHora } from "@/lib/vales-formato";
import { listarZonas } from "@/lib/zonas";

type Props = { params: Promise<{ zona: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { zona } = await params;
  const zonas = await listarZonas().catch(() => []);
  const encontrada = zonas.find((z) => z.slug === zona);
  return { title: encontrada ? `Detalle de Zona: ${encontrada.nombre}` : "Zonas" };
}

export default function ZonaDetallePage({ params }: Props) {
  return (
    <Suspense
      fallback={<p className="text-body-md text-on-surface-variant">Cargando zona…</p>}
    >
      <Zona params={params} />
    </Suspense>
  );
}

async function Zona({ params }: Props) {
  const { zona: slug } = await params;
  const zona = (await listarZonas()).find((z) => z.slug === slug);
  if (!zona) notFound();

  return (
    <>
      <PageHeader
        breadcrumbs={[
          { label: "Inicio", href: "/" },
          { label: "Zonas", href: "/zonas" },
          { label: zona.nombre },
        ]}
        title={zona.nombre}
        actions={
          <>
            <ButtonLink
              href={`/inventario/pedidos/nuevo?zona=${zona.slug}`}
              variant="secondary"
              icon="inventory_2"
            >
              Solicitar insumo
            </ButtonLink>
            {zona.slug === QUIROFANO ? (
              <ButtonLink href="/cirugias/nueva" icon="add">
                {zona.etiqueta_agenda ?? "Programar cirugía"}
              </ButtonLink>
            ) : null}
          </>
        }
      />
      <DetalleZona slug={zona.slug} nombre={zona.nombre} />
    </>
  );
}

async function DetalleZona({ slug, nombre }: { slug: string; nombre: string }) {
  const sesion = await requerirSesion();
  if (!puedeVerZona(sesion, slug)) notFound();

  const { fecha } = ahoraEnMexico();
  const inicioDelDia = `${fecha}T00:00:00-06:00`;

  let datos;
  try {
    datos = await Promise.all([
      pacientesEnZona(slug),
      cargosDeZonaDesde(slug, inicioDelDia),
      listarTarifas(slug),
      slug === QUIROFANO ? listarCirugias({ zona: slug, desde: fecha, limite: 50 }) : [],
    ]);
  } catch (error) {
    return (
      <p role="alert" className={`${CARD} p-6 text-body-md text-error`}>
        No se pudo cargar la zona. {(error as Error).message}
      </p>
    );
  }
  const [pacientes, consumos, tarifas, cirugias] = datos;
  const ahora = marcaActual();
  const totalHoy = consumos.reduce((suma, c) => suma + Number(c.importe), 0);

  return (
    <>
      <section aria-labelledby="pacientes-zona" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 id="pacientes-zona" className="text-title-lg text-on-surface">
            Pacientes en la zona
          </h2>
          <span className="text-body-sm text-on-surface-variant tabular-nums">
            {pacientes.length} {pacientes.length === 1 ? "paciente" : "pacientes"}
          </span>
        </div>
        {pacientes.length > 0 ? (
          <div className={`${CARD} overflow-hidden`}>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left whitespace-nowrap">
                <thead className="border-b border-outline-variant/60 bg-surface-container-low">
                  <tr>
                    {["Paciente", "Médico a cargo", "Entró", "Tiempo en la zona", "Estado"].map(
                      (titulo) => (
                        <th
                          key={titulo}
                          scope="col"
                          className="px-5 py-3.5 text-label-md text-on-surface-variant"
                        >
                          {titulo}
                        </th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/40">
                  {pacientes.map(({ estancia_id, entrada, paciente }) =>
                    paciente ? (
                      <tr
                        key={estancia_id}
                        className="transition-colors hover:bg-surface-container-low/60"
                      >
                        <td className="px-5 py-3.5 text-body-md">
                          <Link
                            href={`/pacientes/${paciente.id}`}
                            className="font-medium text-primary hover:underline"
                          >
                            {paciente.nombre}
                          </Link>{" "}
                          <span className="text-on-surface-variant">({paciente.edad} años)</span>
                        </td>
                        <td className="px-5 py-3.5 text-body-md text-on-surface-variant">
                          {paciente.medico || "—"}
                        </td>
                        <td className="px-5 py-3.5 text-body-md text-on-surface-variant tabular-nums">
                          {formatoFechaHora(entrada)}
                        </td>
                        <td className="px-5 py-3.5 text-body-md text-on-surface-variant tabular-nums">
                          {formatoDuracion(minutosEntre(entrada, null, ahora))}
                        </td>
                        <td className="px-5 py-3.5">
                          <StatusBadge compact tone={ESTADO_PACIENTE[paciente.estado].tone}>
                            {ESTADO_PACIENTE[paciente.estado].label}
                          </StatusBadge>
                        </td>
                      </tr>
                    ) : null,
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <p className={`${CARD} p-6 text-body-md text-on-surface-variant`}>
            No hay pacientes en esta zona.
          </p>
        )}
      </section>

      <section
        className={`grid grid-cols-1 items-stretch gap-6 ${slug === QUIROFANO ? "lg:grid-cols-2" : ""}`}
      >
        <div className={`${CARD} flex flex-col gap-4 p-6`}>
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-title-lg text-on-surface">Consumo de hoy</h2>
            <span className="text-label-md text-on-surface-variant tabular-nums">
              {dinero.format(totalHoy)} sin IVA
            </span>
          </div>
          {consumos.length > 0 ? (
            <ul className="divide-y divide-outline-variant/40">
              {consumos.map((c) => (
                <li
                  key={c.id}
                  className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div>
                    <p className="text-body-md font-medium text-on-surface">{c.concepto}</p>
                    <p className="text-body-sm text-on-surface-variant">
                      {formatoSoloHora(c.momento)} hrs · {c.categoria}
                      {c.detalle ? ` · ${c.detalle}` : ""}
                    </p>
                  </div>
                  <span className="shrink-0 text-label-lg text-on-surface tabular-nums">
                    {formatoCantidad(c.cantidad)} {c.unidad}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-body-md text-on-surface-variant">
              Sin consumo registrado hoy.
            </p>
          )}
        </div>

        {slug === QUIROFANO ? (
          <div className={`${CARD} flex flex-col gap-4 p-6`}>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-title-lg text-on-surface">Cirugías de hoy en adelante</h2>
              <Link href="/cirugias" className="text-label-md text-primary hover:underline">
                Ver todas
              </Link>
            </div>
            {cirugias.length > 0 ? (
              <ul className="divide-y divide-outline-variant/40">
                {cirugias.map((c) => (
                  <li key={c.id} className="py-3 first:pt-0 last:pb-0">
                    <Link
                      href={`/cirugias/${c.id}`}
                      className="flex items-start justify-between gap-3"
                    >
                      <span>
                        <span className="block text-body-md font-medium text-on-surface hover:text-primary">
                          {c.procedimiento}
                        </span>
                        <span className="block text-body-sm text-on-surface-variant">
                          {c.paciente?.nombre ?? "—"}
                          {c.hora ? ` · ${formatoHora(c.hora)} hrs` : ""}
                          {c.inicio
                            ? ` · ${formatoDuracion(minutosEntre(c.inicio, c.fin, ahora))}`
                            : ""}
                        </span>
                        {c.personal.length > 0 ? (
                          <span className="block text-body-sm text-on-surface-variant">
                            {c.personal.map((p) => p.nombre).join(", ")}
                          </span>
                        ) : null}
                      </span>
                      <StatusBadge compact tone={ESTADO_CIRUGIA[c.estado].tone}>
                        {ESTADO_CIRUGIA[c.estado].label}
                      </StatusBadge>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-body-md text-on-surface-variant">
                No hay cirugías programadas desde hoy.
              </p>
            )}
          </div>
        ) : null}
      </section>

      <ZoneCosts
        zonaSlug={slug}
        zoneName={nombre}
        tarifas={tarifas}
        editable={sesion.direccion}
      />
      <Tabuladores
        tarifas={tarifas.filter((t) => t.usa_tabulador)}
        editable={sesion.direccion}
      />
    </>
  );
}
