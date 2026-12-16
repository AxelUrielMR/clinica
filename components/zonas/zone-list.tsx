import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { iconoDeZona } from "@/lib/zonas-formato";
import type { Zona } from "@/lib/zonas";

/** Cuadrícula de zonas. */
export function ZoneList({ zonas }: { zonas: Zona[] }) {
  return (
    <section
      aria-label="Listado de zonas"
      className="grid grid-cols-1 items-stretch gap-6 md:grid-cols-2"
    >
      {zonas.map((zona) => (
        <Link
          key={zona.slug}
          href={`/zonas/${zona.slug}`}
          className="flex h-full items-center gap-3.5 rounded-lg border border-outline-variant/60 bg-surface-container-lowest p-6 shadow-sm transition-colors hover:border-primary/60 hover:bg-surface-container-low/40"
        >
          <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-primary-container text-on-primary-container">
            <Icon name={iconoDeZona(zona.icono)} className="text-[24px]" />
          </span>
          <h2 className="text-title-lg text-on-surface">{zona.nombre}</h2>
        </Link>
      ))}
    </section>
  );
}
