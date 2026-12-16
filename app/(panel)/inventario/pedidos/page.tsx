import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { StatusBadge } from "@/components/ui/status-badge";
import { TableFooterEnlaces } from "@/components/ui/table-footer-enlaces";
import { requerirSesion } from "@/lib/auth";
import { paginaDeVales, type EstadoVale } from "@/lib/vales";
import { ESTADO_VALE, formatoFecha, formatoHora } from "@/lib/vales-formato";

export const metadata: Metadata = { title: "Pedidos a Dirección" };

const CARD =
  "rounded-lg border border-outline-variant/60 bg-surface-container-lowest shadow-sm";

type Props = { searchParams: Promise<{ estado?: string; pagina?: string }> };

const POR_PAGINA = 25;

const FILTROS: { estado?: EstadoVale; label: string }[] = [
  { label: "Todos" },
  { estado: "pendiente", label: "Pendientes" },
  { estado: "autorizado", label: "Autorizados" },
  { estado: "rechazado", label: "Rechazados" },
];

export default function ValesPage({ searchParams }: Props) {
  return (
    <>
      <PageHeader
        breadcrumbs={[
          { label: "Inicio", href: "/" },
          { label: "Inventario", href: "/inventario" },
          { label: "Pedidos a Dirección" },
        ]}
        title="Pedidos a Dirección"
        actions={
          <ButtonLink href="/inventario/pedidos/nuevo" icon="add">
            Pedir insumos
          </ButtonLink>
        }
      />
      <Suspense fallback={<Cargando />}>
        <ListaVales searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function ListaVales({ searchParams }: Props) {
  const sesion = await requerirSesion();
  const { estado: filtro, pagina: paginaTexto } = await searchParams;
  const estado = FILTROS.find((f) => f.estado && f.estado === filtro)?.estado;
  const pagina = Math.max(1, Math.floor(Number(paginaTexto)) || 1);

  let vales, total;
  try {
    ({ vales, total } = await paginaDeVales({ estado, pagina, porPagina: POR_PAGINA }));
  } catch (error) {
    return (
      <p role="alert" className={`${CARD} p-6 text-body-md text-error`}>
        No se pudieron cargar los pedidos. {(error as Error).message}
      </p>
    );
  }

  return (
    <section className="flex flex-col gap-4">
      <nav aria-label="Filtrar por estado" className="flex flex-wrap gap-2">
        {FILTROS.map((f) => {
          const activo = f.estado === estado;
          return (
            <Link
              key={f.label}
              href={f.estado ? `/inventario/pedidos?estado=${f.estado}` : "/inventario/pedidos"}
              aria-current={activo ? "page" : undefined}
              className={`rounded-full border px-3.5 py-1.5 text-label-md transition-colors ${
                activo
                  ? "border-primary bg-primary-container text-on-primary-container"
                  : "border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-low"
              }`}
            >
              {f.label}
            </Link>
          );
        })}
      </nav>

      {total === 0 ? (
        <div className={`${CARD} flex flex-col items-center gap-2 p-10 text-center`}>
          <Icon name="receipt_long" className="text-[32px] text-outline" />
          <p className="text-body-md text-on-surface-variant">
            {estado
              ? `No hay pedidos ${ESTADO_VALE[estado].label.toLowerCase()}s.`
              : sesion.direccion
                ? "Ninguna zona ha mandado pedidos todavía."
                : "Tu zona no ha mandado pedidos todavía."}
          </p>
        </div>
      ) : (
        <div className={`${CARD} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left whitespace-nowrap">
              <thead className="border-b border-outline-variant/60 bg-surface-container-low">
                <tr>
                  {["Folio", "Fecha", "Área", "Solicita", "Paciente", "Insumos", "Estado"].map(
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
                {vales.map((vale) => (
                  <tr
                    key={vale.id}
                    className="relative transition-colors hover:bg-surface-container-low/60"
                  >
                    <td className="px-5 py-3.5 text-label-lg text-primary tabular-nums">
                      {/* El enlace cubre toda la fila */}
                      <Link
                        href={`/inventario/pedidos/${vale.id}`}
                        className="after:absolute after:inset-0 hover:underline"
                      >
                        #{vale.id}
                      </Link>
                    </td>
                    <td className="px-5 py-3.5 text-body-md text-on-surface-variant tabular-nums">
                      {formatoFecha(vale.fecha)} · {formatoHora(vale.hora)}
                    </td>
                    <td className="px-5 py-3.5 text-body-md text-on-surface">
                      {vale.zona?.nombre_corto ?? vale.zona_slug}
                    </td>
                    <td className="px-5 py-3.5 text-body-md text-on-surface-variant">
                      {vale.solicitante}
                    </td>
                    <td className="px-5 py-3.5 text-body-md text-on-surface-variant">
                      {vale.paciente || "—"}
                      {vale.cama ? ` · Cama ${vale.cama}` : ""}
                    </td>
                    <td className="px-5 py-3.5 text-body-md text-on-surface-variant tabular-nums">
                      {vale.items[0]?.count ?? 0}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="flex items-center gap-2">
                        <StatusBadge compact tone={ESTADO_VALE[vale.estado].tone}>
                          {ESTADO_VALE[vale.estado].label}
                        </StatusBadge>
                        {vale.recibido_en ? (
                          <StatusBadge compact tone="info">
                            Recibido
                          </StatusBadge>
                        ) : null}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <TableFooterEnlaces
            summary={
              vales.length
                ? `Mostrando ${(pagina - 1) * POR_PAGINA + 1}–${(pagina - 1) * POR_PAGINA + vales.length} de ${total} pedidos`
                : `Esta página ya no tiene pedidos (hay ${total})`
            }
            pagina={pagina}
            totalPaginas={Math.max(1, Math.ceil(total / POR_PAGINA))}
            href={(n) => {
              const params = new URLSearchParams();
              if (estado) params.set("estado", estado);
              if (n > 1) params.set("pagina", String(n));
              const query = params.toString();
              return query ? `/inventario/pedidos?${query}` : "/inventario/pedidos";
            }}
          />
        </div>
      )}
    </section>
  );
}

function Cargando() {
  return (
    <p className={`${CARD} p-6 text-body-md text-on-surface-variant`}>Cargando pedidos…</p>
  );
}
