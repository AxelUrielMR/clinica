import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { ButtonLink } from "@/components/ui/button";
import { Icon, type IconName } from "@/components/ui/icon";
import { StatusBadge } from "@/components/ui/status-badge";
import { getSesion, requerirSesion } from "@/lib/auth";
import { listarCirugias } from "@/lib/cuentas";
import { productosBajoMinimo } from "@/lib/inventario";
import { estadoStock } from "@/lib/inventario-formato";
import { NAV_ITEMS } from "@/lib/navigation";
import { resumenPacientes } from "@/lib/pacientes";
import { notificacionesDe } from "@/lib/vales";
import { ahoraEnMexico, formatoMomento } from "@/lib/vales-formato";
import { zonaVisible } from "@/lib/vista";
import { listarZonas } from "@/lib/zonas";

export const metadata: Metadata = { title: "Inicio" };

const CARD =
  "rounded-lg border border-outline-variant/60 bg-surface-container-lowest shadow-sm";

const ACCESOS: Record<string, string> = {
  "/zonas": "Áreas de la clínica",
  "/inventario": "Existencias y alertas",
  "/proveedores": "Cotizaciones y precios",
  "/cirugias": "Programación y tiempos",
  "/pacientes": "Directorio y cuentas",
  "/configuracion": "Cuentas y zonas",
};

export default function InicioPage() {
  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: "Clínica Ángeles" }, { label: "Inicio" }]}
        title="Resumen operativo"
        actions={
          <ButtonLink href="/pacientes/nuevo" icon="person_add">
            Nuevo ingreso
          </ButtonLink>
        }
      />

      {/* Solo Dirección; lee la sesión, por eso va en Suspense */}
      <Suspense fallback={null}>
        <PedidosPorAutorizar />
      </Suspense>

      <Suspense fallback={<IndicadoresCargando />}>
        <Indicadores />
      </Suspense>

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
                    {ACCESOS[item.href]}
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

const GRID_INDICADORES = "grid grid-cols-1 items-stretch gap-5 sm:grid-cols-2 xl:grid-cols-3";

function IndicadoresCargando() {
  return (
    <section aria-label="Indicadores clave" aria-busy="true" className={GRID_INDICADORES}>
      {["Pacientes activos", "Stock crítico", "Cirugías de hoy"].map((label) => (
        <article key={label} className={`${CARD} flex h-full flex-col gap-3 p-6`}>
          <span className="text-label-lg text-on-surface-variant">{label}</span>
          <p className="text-display-lg text-outline">—</p>
        </article>
      ))}
    </section>
  );
}

/**
 * Pacientes, stock y cirugías reales. RLS deja a cada zona ver solo lo
 * suyo; si Dirección eligió una zona en el topbar, se filtra por ella.
 */
async function Indicadores() {
  await requerirSesion();
  const zona = await zonaVisible();
  const { fecha: hoy } = ahoraEnMexico();

  const [pacientes, alertas, cirugias] = await Promise.allSettled([
    resumenPacientes(hoy, zona),
    productosBajoMinimo(),
    listarCirugias({ desde: hoy, zona: zona ?? undefined }),
  ]);

  const deHoy =
    cirugias.status === "fulfilled"
      ? cirugias.value.filter((c) => c.fecha === hoy && c.estado !== "cancelada")
      : null;
  const enCurso = deHoy?.filter((c) => c.estado === "en-curso").length ?? 0;
  const pendientes = deHoy?.filter((c) => c.estado === "programada").length ?? 0;
  const bajoMinimo =
    alertas.status === "fulfilled"
      ? alertas.value.filter((p) => !zona || p.zona_slug === zona)
      : null;

  return (
    <section aria-label="Indicadores clave" className={GRID_INDICADORES}>
      <KpiCard
        label="Pacientes activos"
        icon="personal_injury"
        iconClassName="bg-primary-container text-on-primary-container"
        href="/pacientes"
      >
        {pacientes.status === "fulfilled" ? (
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-display-lg text-on-surface tabular-nums">
              {pacientes.value.activos}
            </p>
            <span className="text-label-md text-on-surface-variant">
              {pacientes.value.ingresosHoy === 1
                ? "1 ingresó hoy"
                : `${pacientes.value.ingresosHoy} ingresaron hoy`}
            </span>
          </div>
        ) : (
          <SinDato error={pacientes.reason} />
        )}
      </KpiCard>

      <KpiCard
        label="Stock crítico"
        icon="warning"
        iconClassName="bg-error-container text-on-error-container"
        href="/inventario"
      >
        {bajoMinimo ? (
          <div className="flex flex-col gap-1">
            <p
              className={`text-display-lg tabular-nums ${bajoMinimo.length ? "text-error" : "text-on-surface"}`}
            >
              {bajoMinimo.length}
            </p>
            <span
              className={`text-label-md ${bajoMinimo.length ? "text-error" : "text-success"}`}
            >
              {bajoMinimo.length ? "Requieren reposición" : "Todo por encima del mínimo"}
            </span>
          </div>
        ) : (
          <SinDato error={alertas.status === "rejected" ? alertas.reason : null} />
        )}
      </KpiCard>

      <KpiCard
        label="Cirugías de hoy"
        icon="surgical"
        iconClassName="bg-success-container text-on-success-container"
        href="/cirugias"
      >
        {deHoy ? (
          <div className="flex flex-col gap-1">
            <p className="text-display-lg text-on-surface tabular-nums">{deHoy.length}</p>
            <span className="text-label-md text-on-surface-variant">
              {enCurso ? `${enCurso} en curso · ` : ""}
              {pendientes === 1 ? "1 por iniciar" : `${pendientes} por iniciar`}
            </span>
          </div>
        ) : (
          <SinDato error={cirugias.status === "rejected" ? cirugias.reason : null} />
        )}
      </KpiCard>
    </section>
  );
}

function SinDato({ error }: { error: unknown }) {
  return (
    <p role="alert" className="text-body-sm text-error">
      No se pudo cargar. {error instanceof Error ? error.message : ""}
    </p>
  );
}

function KpiCard({
  label,
  icon,
  iconClassName,
  href,
  children,
}: {
  label: string;
  icon: IconName;
  iconClassName: string;
  href: string;
  children: React.ReactNode;
}) {
  return (
    <article
      className={`${CARD} flex h-full flex-col justify-between gap-3 p-6`}
    >
      <header className="flex items-center justify-between gap-3">
        <Link href={href} className="text-label-lg text-on-surface-variant hover:text-primary hover:underline">
          {label}
        </Link>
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

/** Los 4 insumos más urgentes por debajo del mínimo (de la zona visible). */
async function ListaAlertas() {
  await requerirSesion();
  let alertas, zonas, zona;
  try {
    [alertas, zonas, zona] = await Promise.all([
      productosBajoMinimo(),
      listarZonas(),
      zonaVisible(),
    ]);
  } catch (error) {
    return (
      <p role="alert" className="text-body-md text-error">
        No se pudieron cargar las alertas. {(error as Error).message}
      </p>
    );
  }
  if (zona) alertas = alertas.filter((p) => p.zona_slug === zona);
  if (alertas.length === 0) {
    return (
      <p className="text-body-md text-on-surface-variant">
        Sin insumos por debajo del mínimo.
      </p>
    );
  }

  const zonaCorta = new Map(zonas.map((z) => [z.slug, z.nombre_corto]));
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
              {p.zona_slug ? (zonaCorta.get(p.zona_slug) ?? p.zona_slug) : "Almacén general"} ·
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

/** Para Dirección: los pedidos de las zonas que esperan autorización. */
async function PedidosPorAutorizar() {
  const sesion = await getSesion();
  if (!sesion?.direccion) return null;

  let pedidos;
  try {
    pedidos = await notificacionesDe(true);
  } catch (error) {
    return (
      <p role="alert" className={`${CARD} p-6 text-body-md text-error`}>
        No se pudieron cargar los pedidos de las zonas. {(error as Error).message}
      </p>
    );
  }

  return (
    <section className={`${CARD} flex flex-col gap-5 p-6 ${pedidos.length ? "border-primary/60" : ""}`}>
      <PanelHeading
        title={
          pedidos.length
            ? `Pedidos de las zonas por autorizar (${pedidos.length})`
            : "Pedidos de las zonas por autorizar"
        }
        description="Lo que las zonas te han pedido y sigue pendiente"
        href="/inventario/pedidos"
        linkLabel="Ver todos"
      />
      {pedidos.length === 0 ? (
        <p className="text-body-md text-on-surface-variant">
          No hay pedidos pendientes de autorizar.
        </p>
      ) : (
        <ul className="divide-y divide-outline-variant/40">
          {pedidos.slice(0, 5).map((pedido) => (
            <li key={pedido.id}>
              <Link
                href={`/inventario/pedidos/${pedido.id}`}
                className="-mx-2 flex items-center justify-between gap-3 rounded-md px-2 py-3 transition-colors hover:bg-surface-container-low"
              >
                <span className="flex min-w-0 items-start gap-3">
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
                    <Icon name="receipt_long" className="text-[18px]" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-body-md font-medium text-on-surface">
                      {pedido.titulo}
                    </span>
                    <span className="block truncate text-body-sm text-on-surface-variant">
                      {pedido.detalle} · {formatoMomento(pedido.creado_en)}
                    </span>
                  </span>
                </span>
                <StatusBadge tone="warning">Pendiente</StatusBadge>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
