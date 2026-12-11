import type { Metadata } from "next";
import Image from "next/image";
import logo from "@/media/logo.jpeg";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = { title: "Iniciar sesión" };

export default function LoginPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-surface p-5">
      <div className="flex w-full max-w-sm flex-col items-center gap-6 rounded-lg border border-outline-variant/60 bg-surface-container-lowest p-8 shadow-sm">
        <Image
          src={logo}
          alt="Centro Médico Quirúrgico Ángeles"
          width={176}
          height={176}
          loading="eager"
          className="h-44 w-44"
        />
        <div className="text-center">
          <h1 className="text-headline-md text-on-surface">Iniciar sesión</h1>
          <p className="mt-1 text-body-md text-on-surface-variant">
            Entra con la cuenta de tu zona.
          </p>
        </div>
        <LoginForm />
      </div>
    </main>
  );
}
