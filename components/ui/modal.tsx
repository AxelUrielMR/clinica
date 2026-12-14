"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "./icon";

/**
 * Diálogo modal que se abre al montarse. Para cerrarlo, desmóntalo: el
 * elemento sale del DOM y el modal se cierra solo. Esc o el botón de cerrar
 * llaman a `onClose`.
 */
export function Modal({
  titulo,
  descripcion,
  onClose,
  ancho = "max-w-lg",
  children,
}: {
  titulo: string;
  descripcion?: ReactNode;
  onClose: () => void;
  /** Clase de ancho máximo, p. ej. "max-w-2xl" */
  ancho?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-label={titulo}
      className={`m-auto w-full ${ancho} rounded-lg border border-outline-variant/60 bg-surface-container-lowest p-6 text-on-surface shadow-xl backdrop:bg-scrim/40`}
    >
      <div className="flex flex-col gap-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-title-lg">{titulo}</h2>
            {descripcion ? (
              <p className="text-body-sm text-on-surface-variant">{descripcion}</p>
            ) : null}
          </div>
          <button
            type="button"
            aria-label="Cerrar"
            onClick={() => ref.current?.close()}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-control text-on-surface-variant hover:bg-surface-container-low"
          >
            <Icon name="close" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

/** Mensaje de error de un formulario. */
export function ErrorFormulario({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p
      role="alert"
      className="flex items-start gap-2 rounded-control bg-error-container px-3 py-2 text-body-sm text-on-error-container"
    >
      <Icon name="warning" className="mt-0.5 text-[16px]" />
      {children}
    </p>
  );
}

/** Aviso temporal abajo a la derecha. */
export function useAviso() {
  const [aviso, setAviso] = useState<string | null>(null);

  useEffect(() => {
    if (!aviso) return;
    const timer = setTimeout(() => setAviso(null), 4000);
    return () => clearTimeout(timer);
  }, [aviso]);

  const elemento = (
    <div role="status" className="fixed right-6 bottom-6 z-30 print:hidden">
      {aviso ? (
        <div className="flex items-center gap-3 rounded-md bg-inverse-surface px-4 py-3 text-inverse-on-surface shadow-lg">
          <Icon name="check_circle" className="text-[20px] text-inverse-primary" />
          <span className="text-body-md">{aviso}</span>
        </div>
      ) : null}
    </div>
  );

  return [elemento, setAviso] as const;
}

/** Etiqueta + control de formulario. */
export function Campo({
  etiqueta,
  opcional = false,
  ayuda,
  className = "",
  children,
}: {
  etiqueta: string;
  opcional?: boolean;
  ayuda?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={`flex flex-col gap-1.5 text-label-md text-on-surface ${className}`}>
      <span>
        {etiqueta}
        {opcional ? <span className="text-on-surface-variant"> (opcional)</span> : null}
      </span>
      {children}
      {ayuda ? <span className="text-body-sm text-on-surface-variant">{ayuda}</span> : null}
    </label>
  );
}
