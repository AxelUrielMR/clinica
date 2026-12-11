"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/ui/icon";
import {
  DEFAULT_SEARCH_PLACEHOLDER,
  NAV_ITEMS,
  type NavItem,
} from "@/lib/navigation";

export function SearchField({
  placeholder = DEFAULT_SEARCH_PLACEHOLDER,
}: {
  placeholder?: string;
}) {
  return (
    <div className="relative flex-1">
      <Icon
        name="search"
        className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[18px] text-outline"
      />
      <input
        type="search"
        placeholder={placeholder}
        aria-label="Buscador global"
        className="w-full rounded-control border border-transparent bg-surface-container-low py-2 pr-4 pl-9 text-body-md text-on-surface outline-none placeholder:text-outline focus:border-primary focus:bg-surface-container-lowest"
      />
    </div>
  );
}

/** Buscador cuyo texto de ayuda depende del módulo activo. */
export function GlobalSearch() {
  const first = usePathname().split("/").filter(Boolean)[0] ?? "";
  const current: NavItem | undefined = NAV_ITEMS.find(
    (item) => item.href === `/${first}`,
  );
  return <SearchField placeholder={current?.searchPlaceholder} />;
}

/**
 * En una vista de detalle (p. ej. /zonas/quirofano) devuelve el módulo
 * al que pertenece; en la raíz de un módulo devuelve null.
 */
function useParentModule() {
  const [first, ...rest] = usePathname().split("/").filter(Boolean);
  if (rest.length === 0) return null;
  return NAV_ITEMS.find((item) => item.href === `/${first}`) ?? null;
}

/** Muestra "Volver a {módulo}" en vistas de detalle; si no, `children`. */
export function BackLinkOr({ children }: { children: ReactNode }) {
  const parent = useParentModule();
  if (!parent) return children;
  return (
    <Link
      href={parent.href}
      className="inline-flex items-center gap-1.5 text-label-lg text-primary hover:underline"
    >
      <Icon name="arrow_back" className="text-[18px]" />
      Volver a {parent.label}
    </Link>
  );
}

/** Oculta `children` en vistas de detalle. */
export function ModuleRootOnly({ children }: { children: ReactNode }) {
  return useParentModule() ? null : children;
}
