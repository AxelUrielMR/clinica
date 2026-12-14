"use client";

import { Button } from "@/components/ui/button";

/** Abre el diálogo de impresión (desde ahí también se guarda como PDF). */
export function BotonImprimir() {
  return (
    <Button icon="print" onClick={() => window.print()} className="print:hidden">
      Imprimir / PDF
    </Button>
  );
}
