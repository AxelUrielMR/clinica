"use client";

import { useActionState, useState } from "react";
import {
  confirmarRecibido,
  resolverVale,
  type EstadoAccion,
} from "@/app/(panel)/vales/actions";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { CAMPO } from "./vale-form";

const INICIAL: EstadoAccion = { error: null };

/** Dirección: autorizar o rechazar un vale pendiente. */
export function ResolverVale({ id }: { id: number }) {
  const [estado, accion, enviando] = useActionState(resolverVale, INICIAL);
  const [rechazando, setRechazando] = useState(false);

  return (
    <form action={accion} className="flex flex-col gap-3">
      <input type="hidden" name="id" value={id} />
      {rechazando ? (
        <>
          <label className="flex flex-col gap-1.5 text-label-md text-on-surface">
            Motivo del rechazo (opcional)
            <textarea name="motivo" rows={3} autoFocus className={`${CAMPO} resize-y`} />
          </label>
          <div className="flex flex-wrap justify-end gap-3">
            <Button variant="secondary" onClick={() => setRechazando(false)} disabled={enviando}>
              Cancelar
            </Button>
            <Button
              type="submit"
              name="decision"
              value="rechazado"
              icon="cancel"
              disabled={enviando}
              className="bg-error! hover:opacity-90 disabled:opacity-60"
            >
              {enviando ? "Rechazando…" : "Confirmar rechazo"}
            </Button>
          </div>
        </>
      ) : (
        <div className="flex flex-wrap justify-end gap-3">
          <Button
            variant="secondary"
            icon="cancel"
            onClick={() => setRechazando(true)}
            disabled={enviando}
          >
            Rechazar
          </Button>
          <Button
            type="submit"
            name="decision"
            value="autorizado"
            icon="check_circle"
            disabled={enviando}
            className="disabled:opacity-60"
          >
            {enviando ? "Autorizando…" : "Autorizar"}
          </Button>
        </div>
      )}
      <MensajeError mensaje={estado.error} />
    </form>
  );
}

/** Zona: confirmar que el material de un vale autorizado llegó. */
export function ConfirmarRecibido({
  id,
  supervisorGuardia,
}: {
  id: number;
  supervisorGuardia: string;
}) {
  const [estado, accion, enviando] = useActionState(confirmarRecibido, INICIAL);

  return (
    <form action={accion} className="flex flex-col gap-3">
      <input type="hidden" name="id" value={id} />
      <label className="flex flex-col gap-1.5 text-label-md text-on-surface">
        Supervisor de guardia que recibe
        <input
          name="supervisor_guardia"
          required
          autoComplete="off"
          defaultValue={supervisorGuardia}
          className={CAMPO}
        />
      </label>
      <div className="flex justify-end">
        <Button
          type="submit"
          icon="verified"
          disabled={enviando}
          className="disabled:opacity-60"
        >
          {enviando ? "Confirmando…" : "Confirmar recibido"}
        </Button>
      </div>
      <MensajeError mensaje={estado.error} />
    </form>
  );
}

function MensajeError({ mensaje }: { mensaje: string | null }) {
  if (!mensaje) return null;
  return (
    <p
      role="alert"
      className="flex items-start gap-2 rounded-control bg-error-container px-3 py-2 text-body-md text-on-error-container"
    >
      <Icon name="warning" className="mt-0.5 text-[18px]" />
      {mensaje}
    </p>
  );
}
