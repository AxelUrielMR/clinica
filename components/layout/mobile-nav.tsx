"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Icon } from "@/components/ui/icon";

/** Botón de menú + panel lateral para pantallas menores a `lg`. */
export function MobileNav({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <div className="lg:hidden">
      <button
        type="button"
        aria-label="Abrir menú"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className="inline-flex h-9 w-9 items-center justify-center rounded-control text-on-surface-variant hover:bg-surface-container-low"
      >
        <Icon name="menu" />
      </button>

      {open ? (
        <div
          className="fixed inset-0 z-40"
          role="dialog"
          aria-modal="true"
          aria-label="Menú principal"
        >
          <button
            type="button"
            aria-label="Cerrar menú"
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-scrim/40"
          />
          <div
            // Cierra al elegir un destino
            onClick={(event) => {
              if ((event.target as HTMLElement).closest("a")) setOpen(false);
            }}
            className="relative h-full w-64 max-w-[85vw] overflow-y-auto bg-surface-container-lowest shadow-xl"
          >
            <button
              type="button"
              aria-label="Cerrar menú"
              onClick={() => setOpen(false)}
              className="absolute top-5 right-3 inline-flex h-9 w-9 items-center justify-center rounded-control text-on-surface-variant hover:bg-surface-container-low"
            >
              <Icon name="close" />
            </button>
            {children}
          </div>
        </div>
      ) : null}
    </div>
  );
}
