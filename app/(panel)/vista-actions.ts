"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { requerirSesion } from "@/lib/auth";
import { COOKIE_VISTA, SLUG_VALIDO } from "@/lib/vista";

/** Dirección cambia la zona que está viendo ("" = todas las zonas). */
export async function cambiarVista(slug: string) {
  const sesion = await requerirSesion();
  // Una cuenta de zona no tiene vista: siempre ve la suya
  if (!sesion.direccion) return;

  const cookieStore = await cookies();
  if (slug && SLUG_VALIDO.test(slug)) {
    cookieStore.set(COOKIE_VISTA, slug, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    redirect(`/zonas/${slug}`);
  }
  cookieStore.delete(COOKIE_VISTA);
  redirect("/");
}
