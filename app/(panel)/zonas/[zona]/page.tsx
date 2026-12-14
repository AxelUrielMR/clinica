import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { Button, ButtonLink } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { ZoneCosts } from "@/components/zonas/zone-costs";
import { zones } from "@/lib/dashboard-data";
import { getZoneCosts } from "@/lib/zone-costs-data";
import { ESTADO_PACIENTE } from "@/lib/pacientes-formato";
import { getZoneDetail, initials } from "@/lib/zone-detail-data";

type Props = { params: Promise<{ zona: string }> };

const CARD =
  "rounded-lg border border-outline-variant/60 bg-surface-container-lowest shadow-sm";

export function generateStaticParams() {
  return zones.map((zone) => ({ zona: zone.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { zona } = await params;
  const zone = zones.find((z) => z.slug === zona);
  return { title: zone ? `Detalle de Zona: ${zone.name}` : "Zonas" };
}

export default async function ZonaDetallePage({ params }: Props) {
  const { zona } = await params;
  const zone = zones.find((z) => z.slug === zona);
  if (!zone) notFound();

  const { patients, consumedToday, staff } = getZoneDetail(zone.slug);

  return (
    <>
      <PageHeader
        breadcrumbs={[
          { label: "Inicio", href: "/" },
          { label: "Zonas", href: "/zonas" },
          { label: zone.name },
        ]}
        title={zone.name}
        actions={
          <>
            <ButtonLink
              href={`/vales/nuevo?zona=${zone.slug}`}
              variant="secondary"
              icon="inventory_2"
            >
              Solicitar insumo
            </ButtonLink>
            {zone.scheduleLabel ? (
              <Button icon="add">{zone.scheduleLabel}</Button>
            ) : null}
          </>
        }
      />

      <section aria-labelledby="pacientes-asignados" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 id="pacientes-asignados" className="text-title-lg text-on-surface">
            Pacientes asignados
          </h2>
          <span className="text-body-sm text-on-surface-variant tabular-nums">
            {patients.length}{" "}
            {patients.length === 1
              ? "procedimiento en curso"
              : "procedimientos en curso"}
          </span>
        </div>
        {patients.length > 0 ? (
          <div className={`${CARD} overflow-hidden`}>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left whitespace-nowrap">
                <thead className="border-b border-outline-variant/60 bg-surface-container-low">
                  <tr>
                    {[
                      "Paciente",
                      "Procedimiento",
                      "Médico a cargo",
                      "Estado",
                    ].map((heading) => (
                      <th
                        key={heading}
                        scope="col"
                        className="px-5 py-3.5 text-label-md text-on-surface-variant"
                      >
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/40">
                  {patients.map((patient) => (
                    <tr
                      key={patient.name}
                      className="transition-colors hover:bg-surface-container-low/60"
                    >
                      <td className="px-5 py-3.5 text-body-md font-medium text-on-surface">
                        {patient.name} ({patient.age} años)
                      </td>
                      <td className="px-5 py-3.5 text-body-md text-on-surface-variant">
                        {patient.procedure}
                      </td>
                      <td className="px-5 py-3.5 text-body-md text-on-surface-variant">
                        {patient.physician}
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge
                          compact
                          tone={ESTADO_PACIENTE[patient.status].tone}
                        >
                          {ESTADO_PACIENTE[patient.status].label}
                        </StatusBadge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <EmptyState className={`${CARD} p-6`}>
            No hay pacientes asignados a esta zona.
          </EmptyState>
        )}
      </section>

      <section className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
        <div className={`${CARD} flex flex-col gap-4 p-6`}>
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-title-lg text-on-surface">
              Inventario consumido reciente
            </h2>
            <span className="text-label-md text-on-surface-variant">Hoy</span>
          </div>
          {consumedToday.length > 0 ? (
            <ul className="divide-y divide-outline-variant/40">
              {consumedToday.map((entry) => (
                <li
                  key={`${entry.item}-${entry.time}`}
                  className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div>
                    <p className="text-body-md font-medium text-on-surface">
                      {entry.item}
                    </p>
                    <p className="text-body-sm text-on-surface-variant">
                      {entry.time} hrs
                    </p>
                  </div>
                  <span
                    className={`shrink-0 text-label-lg tabular-nums ${
                      entry.critical ? "text-error" : "text-on-surface"
                    }`}
                  >
                    −{entry.quantity} {entry.unit}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState>Sin consumo de insumos registrado hoy.</EmptyState>
          )}
        </div>

        <div className={`${CARD} flex flex-col gap-4 p-6`}>
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-title-lg text-on-surface">Personal asignado</h2>
            <span className="text-label-md text-on-surface-variant tabular-nums">
              {staff.length} en turno
            </span>
          </div>
          {staff.length > 0 ? (
            <ul className="divide-y divide-outline-variant/40">
              {staff.map((member) => (
                <li
                  key={member.name}
                  className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="flex items-center gap-3">
                    <span
                      aria-hidden="true"
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-container text-label-md text-on-primary-container"
                    >
                      {initials(member.name)}
                    </span>
                    <div>
                      <p className="text-body-md font-medium text-on-surface">
                        {member.name}
                      </p>
                      <p className="text-body-sm text-on-surface-variant">
                        {member.role}
                      </p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState>Sin personal asignado en este turno.</EmptyState>
          )}
        </div>
      </section>

      <ZoneCosts
        zoneName={zone.name}
        initialCosts={getZoneCosts(zone.slug)}
      />
    </>
  );
}

function EmptyState({
  className = "",
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <p className={`text-body-md text-on-surface-variant ${className}`}>
      {children}
    </p>
  );
}
