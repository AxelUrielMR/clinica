"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { Icon } from "@/components/ui/icon";
import type { Notificacion } from "@/lib/vales";
import { formatoMomento } from "@/lib/vales-formato";

const BOTON =
  "relative inline-flex h-9 w-9 cursor-pointer list-none items-center justify-center rounded-control text-on-surface-variant transition-colors hover:bg-surface-container-low [&::-webkit-details-marker]:hidden";

function etiqueta(total: number) {
  return total === 0 ? "Notificaciones" : `Notificaciones, ${total} sin atender`;
}

function Punto({ total }: { total: number }) {
  if (total === 0) return null;
  return (
    <span
      aria-hidden="true"
      className="absolute -top-0.5 -right-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-error px-1 text-[10px] leading-none font-semibold text-on-error tabular-nums"
    >
      {total > 9 ? "9+" : total}
    </span>
  );
}

/** Campana sin menú: mientras carga o cuando no hay sesión. */
export function BotonCampana({ total }: { total: number }) {
  return (
    <span aria-label={etiqueta(total)} role="img" className={BOTON}>
      <Icon name="notifications" />
      <Punto total={total} />
    </span>
  );
}

export function MenuNotificaciones({
  avisos,
  vacio,
}: {
  avisos: Notificacion[];
  vacio: string;
}) {
  const menu = useRef<HTMLDetailsElement>(null);

  // Se cierra al hacer clic fuera o con Escape
  useEffect(() => {
    function cerrar(event: MouseEvent | KeyboardEvent) {
      const detalles = menu.current;
      if (!detalles?.open) return;
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !detalles.contains(event.target as Node)) {
        detalles.open = false;
      }
    }
    document.addEventListener("click", cerrar);
    document.addEventListener("keydown", cerrar);
    return () => {
      document.removeEventListener("click", cerrar);
      document.removeEventListener("keydown", cerrar);
    };
  }, []);

  const cerrarMenu = () => {
    if (menu.current) menu.current.open = false;
  };

  return (
    <details ref={menu} className="relative">
      <summary aria-label={etiqueta(avisos.length)} className={BOTON}>
        <Icon name="notifications" />
        <Punto total={avisos.length} />
      </summary>
      <div className="absolute right-0 z-30 mt-2 w-80 max-w-[calc(100vw-2.5rem)] overflow-hidden rounded-lg border border-outline-variant/60 bg-surface-container-lowest shadow-lg">
        <p className="border-b border-outline-variant/50 px-4 py-3 text-label-lg text-on-surface">
          Notificaciones
        </p>
        {avisos.length === 0 ? (
          <p className="px-4 py-6 text-center text-body-sm text-on-surface-variant">{vacio}</p>
        ) : (
          <ul className="max-h-96 divide-y divide-outline-variant/40 overflow-y-auto">
            {avisos.map((aviso) => (
              <li key={aviso.id}>
                <Link
                  href={`/inventario/pedidos/${aviso.id}`}
                  onClick={cerrarMenu}
                  className="flex items-start gap-3 px-4 py-3 transition-colors hover:bg-surface-container-low"
                >
                  <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
                    <Icon name="receipt_long" className="text-[18px]" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-label-lg text-on-surface">{aviso.titulo}</span>
                    <span className="block truncate text-body-sm text-on-surface-variant">
                      {aviso.detalle}
                    </span>
                    <span className="block text-label-sm text-outline">
                      {formatoMomento(aviso.creado_en)}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <Link
          href="/inventario/pedidos"
          onClick={cerrarMenu}
          className="flex items-center justify-center gap-1 border-t border-outline-variant/50 px-4 py-2.5 text-label-md text-primary hover:bg-surface-container-low"
        >
          Ver todos los pedidos
          <Icon name="arrow_forward" className="text-[16px]" />
        </Link>
      </div>
    </details>
  );
}
