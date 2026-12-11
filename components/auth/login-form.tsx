"use client";

import { useActionState } from "react";
import { iniciarSesion, type EstadoLogin } from "@/app/login/actions";
import { Icon } from "@/components/ui/icon";

const FIELD =
  "rounded-control border border-outline-variant bg-surface-container-lowest px-3 py-2 text-body-md text-on-surface outline-none placeholder:text-outline focus:border-primary";

const INICIAL: EstadoLogin = { error: null, correo: "" };

export function LoginForm() {
  const [estado, accion, enviando] = useActionState(iniciarSesion, INICIAL);

  return (
    <form action={accion} className="flex w-full flex-col gap-4">
      <label className="flex flex-col gap-1.5 text-label-md">
        Correo
        <input
          // Conserva lo escrito si hubo error
          key={estado.correo}
          name="correo"
          type="email"
          autoComplete="username"
          required
          defaultValue={estado.correo}
          placeholder="quirofano@…"
          className={FIELD}
        />
      </label>
      <label className="flex flex-col gap-1.5 text-label-md">
        Contraseña
        <input
          name="contrasena"
          type="password"
          autoComplete="current-password"
          required
          className={FIELD}
        />
      </label>

      {estado.error ? (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-control bg-error-container px-3 py-2 text-body-md text-on-error-container"
        >
          <Icon name="warning" className="mt-0.5 text-[18px]" />
          {estado.error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={enviando}
        className="inline-flex items-center justify-center rounded-control bg-primary px-4 py-2.5 text-label-lg text-on-primary shadow-sm transition-colors hover:bg-secondary disabled:opacity-60"
      >
        {enviando ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
