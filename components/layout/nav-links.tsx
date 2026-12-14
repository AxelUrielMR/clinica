"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/ui/icon";
import type { NavItem } from "@/lib/navigation";

type Props = {
  items: readonly NavItem[];
  /** Contadores por ruta, p. ej. `{ "/inventario": 6 }`. */
  badges?: Record<string, number>;
};

function isActive(pathname: string | null, href: string) {
  if (pathname === null) return false;
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

/** Módulos que una zona ve, limitados a sus propios datos. */
const ZONE_MODULES = ["/inventario", "/pacientes"];

/** Lista sin ruta activa: sirve de fallback mientras se resuelve la URL. */
export function NavList({
  items,
  badges = {},
  pathname,
}: Props & { pathname: string | null }) {
  return (
    <nav aria-label="Módulos principales" className="flex flex-col gap-1">
      {items.map((item) => {
        const active = isActive(pathname, item.href);
        const badge = badges[item.href];
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`flex items-center justify-between gap-3 rounded-control px-3 py-2.5 transition-colors ${
              active
                ? "bg-primary-container text-on-primary-container"
                : "text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
            }`}
          >
            <span className="flex items-center gap-3">
              <Icon name={item.icon} filled={active} />
              <span className="text-label-lg">{item.label}</span>
            </span>
            {badge ? (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-error px-1.5 text-label-sm text-on-error tabular-nums">
                {badge}
                <span className="sr-only"> alertas</span>
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}

/**
 * Menú con la ruta activa. Con una zona (la de la cuenta, o la que
 * Dirección está viendo) quedan Inicio, esa zona y su inventario (con los
 * pedidos a Dirección) y
 * pacientes; sin zona se ven todos los módulos.
 */
export function ActiveNavList({
  items,
  zones,
  zonaMenu,
  ...props
}: Props & {
  zones: { slug: string; name: string; icon: IconName }[];
  /** `slug` de la zona del menú; null = todos los módulos */
  zonaMenu: string | null;
}) {
  const pathname = usePathname();
  const zone = zones.find((z) => z.slug === zonaMenu);
  const visible: readonly NavItem[] = zone
    ? [
        ...items.filter((item) => item.href === "/"),
        { href: `/zonas/${zone.slug}`, label: zone.name, icon: zone.icon },
        ...items.filter(
          (item) =>
            ZONE_MODULES.includes(item.href) ||
            (item.href === "/cirugias" && zone.slug === "quirofano"),
        ),
      ]
    : items;
  return <NavList {...props} items={visible} pathname={pathname} />;
}
