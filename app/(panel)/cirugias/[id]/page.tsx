import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CirugiaAcciones } from "@/components/cirugias/cirugia-acciones";
import { CargarEquipo, EliminarCargo } from "@/components/cuentas/acciones-paciente";
import { RegistrarCargo } from "@/components/cuentas/registrar-cargo";
import { Totales } from "@/components/cuentas/tabla-cuenta";
import { PageHeader } from "@/components/layout/page-header";
import { ButtonLink } from "@/components/ui/button";
import { CARD } from "@/components/ui/estilos";
import { StatusBadge } from "@/components/ui/status-badge";
import { requerirSesion } from "@/lib/auth";
import {
  cargosDeCirugia,
  insumosParaCargo,
  leerCirugia,
  listarTarifas,
} from "@/lib/cuentas";
import {
  CATEGORIAS_CARGO,
  ESTADO_CIRUGIA,
  dinero,
  formatoCantidad,
  formatoDuracion,
  formatoFechaHora,
  formatoSoloHora,
  horasACobrar,
  minutosEntre,
  totales,
  marcaActual,
} from "@/lib/cuentas-formato";
import { formatoFecha, formatoHora } from "@/lib/vales-formato";
import { listarZonas } from "@/lib/zonas";

export const metadata: Metadata = { title: "Cirugía" };

type Props = { params: Promise<{ id: string }> };

const CELL = "px-3 py-2.5 first:pl-5 last:pr-5";

const TITULO_CATEGORIA: Record<(typeof CATEGORIAS_CARGO)[number], string> = {
  Material: "Material",
  Medicamento: "Medicamentos",
  "Medicamento controlado": "Medicamentos controlados",
  Servicio: "Uso de sala y equipo",
};

export default function CirugiaPage({ params }: Props) {
  return (
    <Suspense
      fallback={<p className="text-body-md text-on-surface-variant">Cargando cirugía…</p>}
    >
      <DetalleCirugia params={params} />
    </Suspense>
  );
}

async function DetalleCirugia({ params }: Props) {
  const sesion = await requerirSesion();
  const { id: idTexto } = await params;
  const id = Number(idTexto);
  if (!/^\d+$/.test(idTexto) || !Number.isSafeInteger(id)) notFound();

  let datos;
  try {
    datos = await Promise.all([
      leerCirugia(id),
      cargosDeCirugia(id),
      insumosParaCargo(),
      listarTarifas(),
      listarZonas(),
    ]);
  } catch (error) {
    return (
      <p role="alert" className={`${CARD} p-6 text-body-md text-error`}>
        No se pudo cargar la cirugía. {(error as Error).message}
      </p>
    );
  }
  const [cirugia, cargos, insumos, todasTarifas, zonas] = datos;
  if (!cirugia) notFound();

  const ahora = marcaActual();
  const estado = ESTADO_CIRUGIA[cirugia.estado];
  const editable = sesion.direccion || sesion.zona === cirugia.zona_slug;
  const tarifas = todasTarifas.filter((t) => t.zona_slug === cirugia.zona_slug);
  const minutos = cirugia.inicio ? minutosEntre(cirugia.inicio, cirugia.fin, ahora) : null;
  const horas = minutos !== null ? horasACobrar(minutos) : undefined;
  const nombresZona = Object.fromEntries(zonas.map((z) => [z.slug, z.nombre_corto]));
  const cerrada = cirugia.estado === "cancelada";

  return (
    <>
      <PageHeader
        breadcrumbs={[
          { label: "Inicio", href: "/" },
          { label: "Cirugías", href: "/cirugias" },
          { label: cirugia.procedimiento },
        ]}
        title={cirugia.procedimiento}
        titleAddon={<StatusBadge tone={estado.tone}>{estado.label}</StatusBadge>}
        actions={
          editable ? (
            <>
              <ButtonLink href={`/cirugias/${id}/editar`} variant="secondary" icon="edit">
                Editar
              </ButtonLink>
              <CirugiaAcciones id={id} estado={cirugia.estado} />
            </>
          ) : null
        }
      />

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className={`${CARD} flex flex-col gap-4 p-5`}>
          <h2 className="text-title-lg text-on-surface">Expediente quirúrgico</h2>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-body-sm">
            <div className="col-span-2">
              <dt className="text-label-md text-on-surface-variant">Paciente</dt>
              <dd>
                <Link
                  href={`/pacientes/${cirugia.paciente_id}`}
                  className="text-body-md font-medium text-primary hover:underline"
                >
                  {cirugia.paciente?.nombre ?? "Ver expediente"}
                </Link>
                {cirugia.paciente ? (
                  <span className="text-on-surface-variant">
                    {" "}
                    · {cirugia.paciente.edad} años
                    {cirugia.paciente.expediente ? ` · ${cirugia.paciente.expediente}` : ""}
                  </span>
                ) : null}
              </dd>
            </div>
            <div>
              <dt className="text-label-md text-on-surface-variant">Fecha</dt>
              <dd className="text-on-surface tabular-nums">
                {formatoFecha(cirugia.fecha)}
                {cirugia.hora ? ` · ${formatoHora(cirugia.hora)} hrs` : ""}
              </dd>
            </div>
            <div>
              <dt className="text-label-md text-on-surface-variant">Sala</dt>
              <dd className="text-on-surface">{cirugia.sala || "—"}</dd>
            </div>
            <div>
              <dt className="text-label-md text-on-surface-variant">Inicio</dt>
              <dd className="text-on-surface tabular-nums">
                {cirugia.inicio ? formatoFechaHora(cirugia.inicio) : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-label-md text-on-surface-variant">Fin</dt>
              <dd className="text-on-surface tabular-nums">
                {cirugia.fin ? formatoFechaHora(cirugia.fin) : "—"}
              </dd>
            </div>
            <div className="col-span-2 rounded-md bg-surface-container-low p-3.5">
              <dt className="text-label-md text-on-surface-variant">Tiempo quirúrgico</dt>
              <dd className="text-title-md text-on-surface tabular-nums">
                {minutos === null
                  ? "Sin iniciar"
                  : `${formatoDuracion(minutos)}${cirugia.fin ? "" : " (en curso)"}`}
              </dd>
            </div>
          </dl>
          {cirugia.notas ? (
            <p className="rounded-md bg-surface-container-low p-3 text-body-sm whitespace-pre-line text-on-surface-variant">
              {cirugia.notas}
            </p>
          ) : null}
        </div>

        <div className={`${CARD} flex flex-col gap-4 p-5`}>
          <h2 className="text-title-lg text-on-surface">Personal asignado</h2>
          {cirugia.personal.length > 0 ? (
            <ul className="divide-y divide-outline-variant/40">
              {cirugia.personal.map((p, i) => (
                <li key={i} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="text-body-md font-medium text-on-surface">{p.nombre}</span>
                  <span className="text-body-sm text-on-surface-variant">{p.rol || "—"}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-body-md text-on-surface-variant">Sin personal registrado.</p>
          )}
        </div>
      </section>

      <section aria-labelledby="consumo" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="consumo" className="text-title-lg text-on-surface">
              Lo que se usó
            </h2>
            <p className="text-body-sm text-on-surface-variant">
              Se carga a la cuenta del paciente en {nombresZona[cirugia.zona_slug] ?? "la zona"}.
            </p>
          </div>
          {editable && !cerrada ? (
            <div className="flex flex-wrap gap-3">
              {horas !== undefined ? (
                <CargarEquipo
                  pacienteId={cirugia.paciente_id}
                  cirugiaId={id}
                  tarifas={tarifas.filter((t) => t.unidad === "hora")}
                  horas={horas}
                  yaCargadas={cargos.flatMap((c) => (c.tarifa_id ? [c.tarifa_id] : []))}
                />
              ) : null}
              <RegistrarCargo
                pacienteId={cirugia.paciente_id}
                cirugiaId={id}
                insumos={insumos}
                stockDeZona={!sesion.direccion}
                tarifas={tarifas}
                nombresZona={nombresZona}
                horasSugeridas={horas ? { [cirugia.zona_slug]: horas } : undefined}
                etiqueta="Registrar consumo"
              />
            </div>
          ) : null}
        </div>

        {CATEGORIAS_CARGO.map((categoria) => {
          const lista = cargos.filter((c) => c.categoria === categoria);
          if (lista.length === 0) return null;
          const suma = totales(lista);
          return (
            <div key={categoria} className={`${CARD} overflow-hidden`}>
              <h3 className="border-b border-outline-variant/60 bg-surface-container-low px-5 py-3 text-title-md text-on-surface">
                {TITULO_CATEGORIA[categoria]}
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <tbody className="divide-y divide-outline-variant/30">
                    {lista.map((c) => (
                      <tr key={c.id} className="align-top text-body-sm">
                        <td className={`${CELL} w-16 text-on-surface-variant tabular-nums`}>
                          {formatoSoloHora(c.momento)}
                        </td>
                        <td className={`${CELL} text-on-surface`}>
                          <span className="font-medium">{c.concepto}</span>
                          {c.detalle || c.notas ? (
                            <span className="block text-on-surface-variant">
                              {[c.detalle, c.notas].filter(Boolean).join(" · ")}
                            </span>
                          ) : null}
                        </td>
                        <td className={`${CELL} text-right whitespace-nowrap tabular-nums`}>
                          {formatoCantidad(c.cantidad)} {c.unidad}
                        </td>
                        <td className={`${CELL} text-right whitespace-nowrap tabular-nums`}>
                          {dinero.format(c.importe)}
                        </td>
                        <td className={`${CELL} w-12 text-right`}>
                          {editable ? <EliminarCargo id={c.id} concepto={c.concepto} /> : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="border-t border-outline-variant/40 px-5 py-3">
                <Totales totales={suma} compacto />
              </div>
            </div>
          );
        })}

        {cargos.length === 0 ? (
          <p className={`${CARD} p-5 text-body-md text-on-surface-variant`}>
            Todavía no se registra material, medicamento ni uso de equipo en esta cirugía.
          </p>
        ) : (
          <div className={`${CARD} p-5`}>
            <Totales totales={totales(cargos)} />
          </div>
        )}
      </section>
    </>
  );
}
