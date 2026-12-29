import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Icon } from "@/components/ui/icon";
import { StatusBadge } from "@/components/ui/status-badge";
import { ConfirmarRecibido, ResolverVale } from "@/components/vales/vale-acciones";
import { requerirSesion } from "@/lib/auth";
import { leerVale, movimientosPedido, type ValeRenglon } from "@/lib/vales";
import {
  ESTADO_VALE,
  formatoFecha,
  formatoHora,
  formatoMomento,
} from "@/lib/vales-formato";

type Props = { params: Promise<{ id: string }> };

const CARD =
  "rounded-lg border border-outline-variant/60 bg-surface-container-lowest shadow-sm";

export const metadata: Metadata = { title: "Pedido a Dirección" };

export default function ValePage({ params }: Props) {
  return (
    <Suspense
      fallback={<p className="text-body-md text-on-surface-variant">Cargando pedido…</p>}
    >
      <DetalleVale params={params} />
    </Suspense>
  );
}

async function DetalleVale({ params }: Props) {
  const sesion = await requerirSesion();
  const { id: idTexto } = await params;
  const id = Number(idTexto);
  if (!/^\d+$/.test(idTexto) || !Number.isSafeInteger(id)) notFound();

  const vale = await leerVale(id);
  if (!vale) notFound();
  // Solo hace falta para confirmar lo recibido
  const porRecibir = vale.estado === "autorizado" && !vale.recibido_en;
  const movimientos = porRecibir ? await movimientosPedido(id) : [];

  const estado = ESTADO_VALE[vale.estado];
  const esDireccion = sesion.direccion;
  const paraPaciente = vale.paciente_id !== null;

  return (
    <>
      <PageHeader
        breadcrumbs={[
          { label: "Inicio", href: "/" },
          { label: "Inventario", href: "/inventario" },
          { label: "Pedidos a Dirección", href: "/inventario/pedidos" },
          { label: `Pedido #${vale.id}` },
        ]}
        title={`Pedido #${vale.id}`}
        titleAddon={
          <>
            <StatusBadge tone={estado.tone}>{estado.label}</StatusBadge>
            {vale.recibido_en ? <StatusBadge tone="info">Recibido</StatusBadge> : null}
          </>
        }
      />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <section className={`${CARD} flex flex-col gap-5 p-6`}>
            <h2 className="text-title-lg text-on-surface">Datos del pedido</h2>
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Dato etiqueta="Fecha">{formatoFecha(vale.fecha)}</Dato>
              <Dato etiqueta="Hora">{formatoHora(vale.hora)}</Dato>
              <Dato etiqueta="Área a surtir">{vale.zona?.nombre ?? vale.zona_slug}</Dato>
              <Dato etiqueta="Solicita">{vale.solicitante}</Dato>
              <Dato etiqueta="Número de cama">{vale.cama}</Dato>
              <Dato etiqueta="Paciente">
                {vale.paciente_id ? (
                  <Link
                    href={`/pacientes/${vale.paciente_id}`}
                    className="text-primary hover:underline"
                  >
                    {vale.paciente || "Ver expediente"}
                  </Link>
                ) : (
                  vale.paciente
                )}
              </Dato>
            </dl>
          </section>

          <section className={`${CARD} overflow-hidden`}>
            <h2 className="px-6 pt-6 pb-4 text-title-lg text-on-surface">
              Medicamentos y material
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead className="border-y border-outline-variant/60 bg-surface-container-low">
                  <tr>
                    <th scope="col" className="px-6 py-3 text-label-md text-on-surface-variant">
                      Medicamento / material
                    </th>
                    <th
                      scope="col"
                      className="px-6 py-3 text-right text-label-md text-on-surface-variant"
                    >
                      Cantidad
                    </th>
                    <th
                      scope="col"
                      className="px-6 py-3 text-right text-label-md text-on-surface-variant"
                    >
                      Surtido
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/40">
                  {vale.items.map((item, indice) => (
                    <tr key={indice}>
                      <td className="px-6 py-3 text-body-md text-on-surface">
                        {item.nombre}
                        {item.producto_id ? null : (
                          <span className="block text-body-sm text-on-surface-variant">
                            No está en el inventario
                          </span>
                        )}
                        {paraPaciente && vale.estado !== "rechazado" ? (
                          <span className="block text-body-sm text-on-surface-variant">
                            {textoCargo(item, Boolean(vale.recibido_en))}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-6 py-3 text-right text-body-md text-on-surface tabular-nums">
                        {item.cantidad}
                      </td>
                      <td
                        className={`px-6 py-3 text-right text-body-md tabular-nums ${
                          item.surtido !== null && item.surtido < item.cantidad
                            ? "text-error"
                            : "text-on-surface-variant"
                        }`}
                      >
                        {item.surtido ?? "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className={`${CARD} flex flex-col gap-5 p-6`}>
            <h2 className="text-title-lg text-on-surface">Entrega y responsables</h2>
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Dato etiqueta="Quien surte">{vale.quien_surte}</Dato>
              <Dato etiqueta="Supervisor de guardia">{vale.supervisor_guardia}</Dato>
              <Dato etiqueta="Supervisor de farmacia">{vale.supervisor_farmacia}</Dato>
              <div className="sm:col-span-2 lg:col-span-3">
                <Dato etiqueta="Observaciones">{vale.observaciones}</Dato>
              </div>
            </dl>
          </section>
        </div>

        <aside className={`${CARD} flex flex-col gap-5 p-6`}>
          <h2 className="text-title-lg text-on-surface">Seguimiento</h2>
          <ol className="flex flex-col gap-4">
            <Paso hecho icono="send" titulo="Solicitado">
              {formatoMomento(vale.creado_en)}
            </Paso>
            {vale.estado === "pendiente" ? (
              <Paso icono="receipt_long" titulo="Esperando a Dirección" />
            ) : (
              <Paso
                hecho
                icono={vale.estado === "autorizado" ? "check_circle" : "cancel"}
                titulo={vale.estado === "autorizado" ? "Autorizado" : "Rechazado"}
                error={vale.estado === "rechazado"}
              >
                {vale.resuelto_en ? formatoMomento(vale.resuelto_en) : null}
                {vale.motivo_rechazo ? (
                  <span className="mt-1 block text-on-surface">
                    Motivo: {vale.motivo_rechazo}
                  </span>
                ) : null}
              </Paso>
            )}
            {vale.estado === "autorizado" ? (
              <Paso
                hecho={Boolean(vale.recibido_en)}
                icono="verified"
                titulo={vale.recibido_en ? "Material recibido" : "Por recibir"}
              >
                {vale.recibido_en
                  ? `${formatoMomento(vale.recibido_en)} · ${vale.supervisor_guardia}`
                  : null}
              </Paso>
            ) : null}
          </ol>

          {vale.estado === "pendiente" && esDireccion ? (
            <div className="border-t border-outline-variant/50 pt-5">
              <ResolverVale id={vale.id} />
            </div>
          ) : null}
          {vale.estado === "pendiente" && !esDireccion ? (
            <p className="border-t border-outline-variant/50 pt-5 text-body-sm text-on-surface-variant">
              Dirección recibió la notificación y debe autorizarlo o rechazarlo.
            </p>
          ) : null}
          {vale.estado === "autorizado" && !vale.recibido_en ? (
            <div className="border-t border-outline-variant/50 pt-5">
              <ConfirmarRecibido
                id={vale.id}
                supervisorGuardia={vale.supervisor_guardia}
                movimientos={movimientos}
                nombreZona={vale.zona?.nombre_corto ?? vale.zona_slug}
                paciente={paraPaciente ? vale.paciente : null}
                cargados={vale.items.filter((i) => i.cargado).map((i) => i.orden)}
              />
            </div>
          ) : null}
        </aside>
      </div>
    </>
  );
}

/** Si el renglón ya está en la cuenta del paciente. */
function textoCargo(item: ValeRenglon, recibido: boolean) {
  if (item.cargado) return "Cargado a la cuenta del paciente";
  if (item.producto_id === null) return "No se carga solo: no tiene precio";
  return recibido
    ? "No se cargó: regístralo en el expediente"
    : "Sin cargar por falta de existencia o de precio: se intenta de nuevo al recibirlo";
}

function Dato({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-label-md text-on-surface-variant">{etiqueta}</dt>
      <dd className="text-body-md whitespace-pre-line text-on-surface">{children || "—"}</dd>
    </div>
  );
}

function Paso({
  icono,
  titulo,
  hecho = false,
  error = false,
  children,
}: {
  icono: "send" | "receipt_long" | "check_circle" | "cancel" | "verified";
  titulo: string;
  hecho?: boolean;
  error?: boolean;
  children?: React.ReactNode;
}) {
  const color = error
    ? "bg-error-container text-on-error-container"
    : hecho
      ? "bg-primary-container text-on-primary-container"
      : "bg-surface-container text-on-surface-variant";
  return (
    <li className="flex items-start gap-3">
      <span
        className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${color}`}
      >
        <Icon name={icono} filled={hecho} className="text-[18px]" />
      </span>
      <div className="min-w-0 pt-1">
        <p className="text-label-lg text-on-surface">{titulo}</p>
        {children ? (
          <p className="text-body-sm text-on-surface-variant">{children}</p>
        ) : null}
      </div>
    </li>
  );
}
