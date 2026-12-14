"use client";

import { useState, useTransition, type FormEvent } from "react";
import { cambiarEstadoCirugia } from "@/app/(panel)/cirugias/actions";
import { Button } from "@/components/ui/button";
import { BOTON_PELIGRO, CAMPO } from "@/components/ui/estilos";
import type { IconName } from "@/components/ui/icon";
import { Campo, ErrorFormulario, Modal, useAviso } from "@/components/ui/modal";
import { momentoParaFormulario, type EstadoCirugia } from "@/lib/cuentas-formato";

type Accion = "iniciar" | "terminar" | "cancelar";

const ACCIONES: Record<Accion, { boton: string; titulo: string; icono: IconName; ayuda: string }> = {
  iniciar: {
    boton: "Iniciar cirugía",
    titulo: "Iniciar cirugía",
    icono: "play_arrow",
    ayuda: "Empieza el tiempo quirúrgico. Si el paciente no está en Quirófano, se traslada a esta hora.",
  },
  terminar: {
    boton: "Terminar cirugía",
    titulo: "Terminar cirugía",
    icono: "stop_circle",
    ayuda: "Termina el tiempo quirúrgico. Después puedes cargar el uso de equipo por esas horas.",
  },
  cancelar: {
    boton: "Cancelar cirugía",
    titulo: "Cancelar cirugía",
    icono: "cancel",
    ayuda: "La cirugía queda cancelada. Los cargos ya hechos no se quitan.",
  },
};

/** Botones para iniciar, terminar o cancelar, según el estado. */
export function CirugiaAcciones({ id, estado }: { id: number; estado: EstadoCirugia }) {
  const [accion, setAccion] = useState<Accion | null>(null);
  const [aviso, setAviso] = useAviso();

  const disponibles: Accion[] =
    estado === "programada" ? ["iniciar", "cancelar"] : estado === "en-curso" ? ["terminar", "cancelar"] : [];

  return (
    <>
      {disponibles.map((a) => (
        <Button
          key={a}
          icon={ACCIONES[a].icono}
          variant={a === "cancelar" ? "secondary" : "primary"}
          onClick={() => setAccion(a)}
        >
          {ACCIONES[a].boton}
        </Button>
      ))}
      {accion ? (
        <AccionDialog
          id={id}
          accion={accion}
          onClose={() => setAccion(null)}
          onDone={(m) => {
            setAccion(null);
            setAviso(m);
          }}
        />
      ) : null}
      {aviso}
    </>
  );
}

function AccionDialog({
  id,
  accion,
  onClose,
  onDone,
}: {
  id: number;
  accion: Accion;
  onClose: () => void;
  onDone: (mensaje: string) => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [enviando, startTransition] = useTransition();
  const info = ACCIONES[accion];

  const enviar = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const datos = new FormData(event.currentTarget);
    startTransition(async () => {
      const r = await cambiarEstadoCirugia({ error: null }, datos);
      if (r.error) setError(r.error);
      else onDone(r.mensaje ?? "Listo");
    });
  };

  return (
    <Modal titulo={info.titulo} descripcion={info.ayuda} onClose={onClose}>
      <form onSubmit={enviar} className="flex flex-col gap-4">
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="accion" value={accion} />
        {accion === "cancelar" ? null : (
          <Campo etiqueta="Fecha y hora">
            <input
              name="momento"
              type="datetime-local"
              required
              defaultValue={momentoParaFormulario()}
              className={CAMPO}
            />
          </Campo>
        )}
        <ErrorFormulario>{error}</ErrorFormulario>
        <div className="flex justify-end">
          <Button
            type="submit"
            icon={info.icono}
            disabled={enviando}
            className={accion === "cancelar" ? BOTON_PELIGRO : "disabled:opacity-60"}
          >
            {enviando ? "Guardando…" : info.boton}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
