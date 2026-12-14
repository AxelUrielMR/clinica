"use client";

import { useTransition } from "react";
import { cambiarVista } from "@/app/(panel)/vista-actions";
import { Icon } from "@/components/ui/icon";

type ZonaVista = { slug: string; name: string };

/**
 * "Ver como" de Dirección, al pie del sidebar. No cambia de cuenta:
 * Dirección sigue en su sesión y solo filtra lo que ve.
 */
export function SelectorVista({
  zones,
  actual,
}: {
  zones: ZonaVista[];
  /** Zona que se está viendo; "" = todas */
  actual: string;
}) {
  const [cambiando, startTransition] = useTransition();
  const value = zones.some((zone) => zone.slug === actual) ? actual : "";

  return (
    <label className="flex flex-col gap-1.5 text-label-md text-on-surface-variant">
      Ver como
      <div className="relative">
        <select
          value={value}
          disabled={cambiando}
          onChange={(event) => {
            const slug = event.target.value;
            startTransition(() => cambiarVista(slug));
          }}
          className="w-full cursor-pointer appearance-none truncate rounded-control border border-outline-variant bg-surface-container-lowest py-2 pr-8 pl-3 text-label-md text-on-surface outline-none focus:border-primary disabled:opacity-60"
        >
          <option value="">Dirección (todas las zonas)</option>
          {zones.map((zone) => (
            <option key={zone.slug} value={zone.slug}>
              {zone.name}
            </option>
          ))}
        </select>
        <Icon
          name="expand_more"
          className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[18px] text-on-surface-variant"
        />
      </div>
    </label>
  );
}

/** Selector compacto del topbar: la misma vista de Dirección. */
export function SelectorVistaCompacto({
  zones,
  actual,
}: {
  zones: ZonaVista[];
  actual: string;
}) {
  const [cambiando, startTransition] = useTransition();
  const value = zones.some((zone) => zone.slug === actual) ? actual : "";

  return (
    <div className="relative hidden items-center gap-2 rounded-control border border-outline-variant/60 bg-surface-container-low py-1.5 pr-2 pl-3 sm:flex">
      <Icon name="location_on" className="text-[16px] text-primary" />
      <select
        aria-label="Ver como zona"
        value={value}
        disabled={cambiando}
        onChange={(event) => {
          const slug = event.target.value;
          startTransition(() => cambiarVista(slug));
        }}
        className="max-w-48 cursor-pointer appearance-none truncate bg-transparent pr-5 text-label-md text-on-surface outline-none disabled:opacity-60"
      >
        <option value="">Zona: Todas las zonas</option>
        {zones.map((zone) => (
          <option key={zone.slug} value={zone.slug}>
            Zona: {zone.name}
          </option>
        ))}
      </select>
      <Icon
        name="expand_more"
        className="pointer-events-none absolute right-2 text-[16px] text-on-surface-variant"
      />
    </div>
  );
}
