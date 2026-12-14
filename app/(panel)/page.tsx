import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Icon, type IconName } from "@/components/ui/icon";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  activePatients,
  estimatedSavingsMxn,
  zones,
} from "@/lib/dashboard-data";
import { productosBajoMinimo } from "@/lib/inventario";
import { estadoStock } from "@/lib/inventario-formato";
import { NAV_ITEMS } from "@/lib/navigation";

export const metadata: Metadata = { title: "Inicio" };

const CARD =
  "rounded-lg border border-outline-variant/60 bg-surface-container-lowest shadow-sm";

const mxn = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
  maximumFractionDigits: 0,
});

export default function InicioPage() {
  const delta = activePatients.deltaVsYesterday;

  const quickLinkHints: Record<string, string> = {
    "/zonas": `${zones.length} áreas activas`,
    "/vales": "Solicitudes de las zonas",
    "/inventario": "Existencias y alertas",
    "/proveedores": "Comparativa",
    "/pacientes": `${activePatients.count} activos`,
    "/configuracion": "Usuarios y roles",
  };

  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: "Clínica Ángeles" }, { label: "Inicio" }]}
        title="Resumen operativo"
        actions={
          <>
            <Button variant="secondary" icon="download">
              Exportar corte
            </Button>
            <Button icon="person_add">Nuevo ingreso</Button>
          </>
        }
      />

      <section
        aria-label="Indicadores clave"
        className="grid grid-cols-1 items-stretch gap-5 sm:grid-cols-2 xl:grid-cols-3"
      >
        <KpiCard
          label="Pacientes activos"
          icon="personal_injury"
          iconClassName="bg-primary-container text-on-primary-container"
        >
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-display-lg text-on-surface tabular-nums">
              {activePatients.count}
            </p>
            <span
              className={`text-label-md ${delta < 0 ? "text-error" : "text-success"}`}
            >
              {delta > 0 ? "+" : ""}
              {delta} respecto a ayer
            </span>
          </div>
        </KpiCard>

        <KpiCard
          label="Stock crítico"
          icon="warning"
          iconClassName="bg-error-container text-on-error-container"
        >
          <div className="flex flex-col gap-1">
            <p className="text-display-lg text-error tabular-nums">
              <Suspense fallback="—">
                <ConteoAlertas />
              </Suspense>
            </p>
            <span className="text-label-md text-error">
              Requieren reposición
            </span>
          </div>
        </KpiCard>

        <KpiCard
          label="Ahorro estimado"
          icon="savings"
          iconClassName="bg-success-container text-on-success-container"
        >
          <div className="flex flex-col gap-1">
            <p className="text-headline-lg text-on-surface tabular-nums">
              {mxn.format(estimatedSavingsMxn)}
            </p>
            <span className="text-label-md text-success">MXN este mes</span>
          </div>
        </KpiCard>
      </section>

      <section>
        <div className={`${CARD} flex flex-col gap-5 p-6`}>
          <PanelHeading
            title="Alertas de inventario bajo"
            description="Insumos por debajo del stock mínimo"
            href="/inventario"
            linkLabel="Ver todo"
          />
          <Suspense
            fallback={
              <p className="text-body-md text-on-surface-variant">Cargando alertas…</p>
            }
          >
            <ListaAlertas />
          </Suspense>
        </div>
      </section>

      <section aria-labelledby="accesos-rapidos" className="flex flex-col gap-3">
        <h2 id="accesos-rapidos" className="text-title-md text-on-surface">
          Accesos rápidos
        </h2>
        <div className="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {NAV_ITEMS.filter((item) => item.href !== "/").map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`${CARD} flex h-full items-center justify-between gap-3 p-4 transition-colors hover:border-primary/60 hover:bg-surface-container-low/40`}
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary-container text-on-primary-container">
                  <Icon name={item.icon} />
                </span>
                <div className="min-w-0">
                  <p className="text-label-lg text-on-surface">{item.label}</p>
                  <p className="truncate text-body-sm text-on-surface-variant">
                    {quickLinkHints[item.href]}
                  </p>
                </div>
              </div>
              <Icon name="chevron_right" className="text-[18px] text-outline" />
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}

function KpiCard({
  label,
  icon,
  iconClassName,
  children,
}: {
  label: string;
  icon: IconName;
  iconClassName: string;
  children: React.ReactNode;
}) {
  return (
    <article
      className={`${CARD} flex h-full flex-col justify-between gap-3 p-6`}
    >
      <header className="flex items-center justify-between gap-3">
        <span className="text-label-lg text-on-surface-variant">{label}</span>
        <span
          className={`inline-flex h-9 w-9 items-center justify-center rounded-md ${iconClassName}`}
        >
          <Icon name={icon} />
        </span>
      </header>
      {children}
    </article>
  );
}

function PanelHeading({
  title,
  description,
  href,
  linkLabel,
}: {
  title: string;
  description: string;
  href: string;
  linkLabel: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <h2 className="text-title-lg text-on-surface">{title}</h2>
        <p className="text-body-sm text-on-surface-variant">{description}</p>
      </div>
      <Link
        href={href}
        className="inline-flex shrink-0 items-center gap-1 text-label-md text-primary hover:underline"
      >
        {linkLabel}
        <Icon name="arrow_forward" className="text-[16px]" />
      </Link>
    </div>
  );
}

async function ConteoAlertas() {
  const alertas = await productosBajoMinimo().catch(() => null);
  return alertas ? alertas.length : "—";
}

/** Los 4 insumos más urgentes por debajo del mínimo. */
async function ListaAlertas() {
  let alertas;
  try {
    alertas = await productosBajoMinimo();
  } catch (error) {
    return (
      <p role="alert" className="text-body-md text-error">
        No se pudieron cargar las alertas. {(error as Error).message}
      </p>
    );
  }
  if (alertas.length === 0) {
    return (
      <p className="text-body-md text-on-surface-variant">
        Sin insumos por debajo del mínimo.
      </p>
    );
  }

  const zonaCorta = new Map(zones.map((zone) => [zone.slug, zone.shortName]));
  return (
    <ul className="divide-y divide-outline-variant/40">
      {alertas.slice(0, 4).map((p) => (
        <li
          key={p.id}
          className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
        >
          <div>
            <p className="text-body-md font-medium text-on-surface">{p.nombre}</p>
            <p className="text-body-sm text-on-surface-variant">
              {p.zona_slug ? (zonaCorta.get(p.zona_slug) ?? "—") : "Almacén general"} ·
              Quedan {p.existencia} {p.unidad} (mín. {p.minimo})
            </p>
          </div>
          {estadoStock(p) === "critico" ? (
            <StatusBadge tone="error">Crítico</StatusBadge>
          ) : (
            <StatusBadge tone="warning">Bajo</StatusBadge>
          )}
        </li>
      ))}
    </ul>
  );
}
