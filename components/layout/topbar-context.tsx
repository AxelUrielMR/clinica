"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Icon } from "@/components/ui/icon";
import { NAV_ITEMS, type NavItem } from "@/lib/navigation";

function SearchField({
  placeholder,
  value,
  onChange,
}: {
  placeholder: string;
  value?: string;
  onChange?: (value: string) => void;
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
        aria-label={placeholder.replace(/\.+$/, "")}
        value={value}
        onChange={onChange ? (event) => onChange(event.target.value) : undefined}
        className="w-full rounded-control border border-transparent bg-surface-container-low py-2 pr-4 pl-9 text-body-md text-on-surface outline-none placeholder:text-outline focus:border-primary focus:bg-surface-container-lowest"
      />
    </div>
  );
}

/**
 * Buscador de los módulos que lo tienen (los que dan `searchPlaceholder`);
 * en los demás no se muestra. Lo escrito queda
 * en `?q=` de la URL (sin ir al servidor); cada vista lo lee con
 * `useSearchParams` para filtrar.
 */
export function GlobalSearch() {
  const first = usePathname().split("/").filter(Boolean)[0] ?? "";
  const current: NavItem | undefined = NAV_ITEMS.find(
    (item) => item.href === `/${first}`,
  );
  const q = useSearchParams().get("q") ?? "";
  // Estado propio: useSearchParams se actualiza en una transición y el
  // campo debe responder de inmediato a cada tecla.
  const [texto, setTexto] = useState(q);
  const [qPrevia, setQPrevia] = useState(q);
  if (q !== qPrevia) {
    // La URL cambió por fuera (otro módulo, atrás/adelante)
    setQPrevia(q);
    setTexto(q);
  }

  function cambiar(valor: string) {
    setTexto(valor);
    setQPrevia(valor.trim());
    const params = new URLSearchParams(window.location.search);
    if (valor.trim()) params.set("q", valor.trim());
    else params.delete("q");
    const query = params.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${query ? `?${query}` : ""}`);
  }

  if (!current?.searchPlaceholder) return null;
  return <SearchField placeholder={current.searchPlaceholder} value={texto} onChange={cambiar} />;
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
