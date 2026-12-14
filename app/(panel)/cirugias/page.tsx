import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { ButtonLink } from "@/components/ui/button";
import { CARD } from "@/components/ui/estilos";
import { StatusBadge } from "@/components/ui/status-badge";
import { TableFooter } from "@/components/ui/table-footer";
import { requerirSesion } from "@/lib/auth";
import { listarCirugias } from "@/lib/cuentas";
import {
  ESTADO_CIRUGIA,
  formatoDuracion,
  minutosEntre,
  marcaActual,
} from "@/lib/cuentas-formato";
import { formatoFecha, formatoHora } from "@/lib/vales-formato";

export const metadata: Metadata = { title: "Cirugías" };

const CELL = "px-3 py-3.5 first:pl-5 last:pr-5";

export default function CirugiasPage() {
  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: "Inicio", href: "/" }, { label: "Cirugías" }]}
        title="Cirugías"
        actions={
          <Suspense fallback={null}>
            <BotonProgramar />
          </Suspense>
        }
      />
      <Suspense
        fallback={<p className="text-body-md text-on-surface-variant">Cargando cirugías…</p>}
      >
        <ListaCirugias />
      </Suspense>
    </>
  );
}

async function BotonProgramar() {
  const sesion = await requerirSesion();
  if (!sesion.direccion && sesion.zona !== "quirofano") return null;
  return (
    <ButtonLink href="/cirugias/nueva" icon="add">
      Programar cirugía
    </ButtonLink>
  );
}

async function ListaCirugias() {
  await requerirSesion();
  let cirugias;
  try {
    cirugias = await listarCirugias();
  } catch (error) {
    return (
      <p role="alert" className={`${CARD} p-6 text-body-md text-error`}>
        No se pudieron cargar las cirugías. {(error as Error).message}
      </p>
    );
  }
  const ahora = marcaActual();

  return (
    <div className={`${CARD} overflow-hidden`}>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead className="border-b border-outline-variant/60 bg-surface-container-low">
            <tr>
              {["Fecha", "Paciente", "Procedimiento", "Cirujano", "Tiempo quirúrgico", "Estado"].map(
                (titulo) => (
                  <th
                    key={titulo}
                    scope="col"
                    className={`${CELL} text-label-md whitespace-nowrap text-on-surface-variant`}
                  >
                    {titulo}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant/40">
            {cirugias.map((c) => {
              const estado = ESTADO_CIRUGIA[c.estado];
              const cirujano =
                c.personal.find((p) => p.rol.toLowerCase().startsWith("cirujano")) ?? c.personal[0];
              return (
                <tr key={c.id} className="transition-colors hover:bg-surface-container-low/60">
                  <td className={`${CELL} text-body-sm whitespace-nowrap text-on-surface-variant tabular-nums`}>
                    {formatoFecha(c.fecha)}
                    {c.hora ? ` · ${formatoHora(c.hora)}` : ""}
                  </td>
                  <td className={`${CELL} text-body-md text-on-surface`}>
                    {c.paciente?.nombre ?? "—"}
                  </td>
                  <td className={`${CELL} text-body-md`}>
                    <Link href={`/cirugias/${c.id}`} className="font-medium text-primary hover:underline">
                      {c.procedimiento}
                    </Link>
                  </td>
                  <td className={`${CELL} text-body-md text-on-surface-variant`}>
                    {cirujano?.nombre ?? "—"}
                  </td>
                  <td className={`${CELL} text-body-sm whitespace-nowrap text-on-surface-variant tabular-nums`}>
                    {c.inicio ? formatoDuracion(minutosEntre(c.inicio, c.fin, ahora)) : "—"}
                  </td>
                  <td className={`${CELL} whitespace-nowrap`}>
                    <StatusBadge compact tone={estado.tone}>
                      {estado.label}
                    </StatusBadge>
                  </td>
                </tr>
              );
            })}
            {cirugias.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-10 text-center text-body-md text-on-surface-variant">
                  Todavía no hay cirugías registradas.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
      <TableFooter summary={`Mostrando ${cirugias.length} ${cirugias.length === 1 ? "cirugía" : "cirugías"}`} />
    </div>
  );
}
