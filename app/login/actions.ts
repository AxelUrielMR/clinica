"use server";

import { redirect } from "next/navigation";
import { inicioDe, leerPerfil, motivoSinAcceso } from "@/lib/auth";
import { crearClienteSupabase, supabaseConfigurado } from "@/lib/supabase/server";

export type EstadoLogin = { error: string | null; correo: string };

export async function iniciarSesion(
  _prev: EstadoLogin,
  formData: FormData,
): Promise<EstadoLogin> {
  const correo = String(formData.get("correo") ?? "").trim().toLowerCase();
  const contrasena = String(formData.get("contrasena") ?? "");

  if (!correo || !contrasena) {
    return { error: "Escribe tu correo y tu contraseña.", correo };
  }
  if (!supabaseConfigurado()) {
    return {
      error: "El inicio de sesión todavía no está conectado a la base de datos.",
      correo,
    };
  }

  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: correo,
    password: contrasena,
  });

  if (error || !data.user) {
    return { error: "Correo o contraseña incorrectos.", correo };
  }

  const perfil = await leerPerfil(supabase, data.user.id);
  const motivo = motivoSinAcceso(perfil);
  if (motivo) {
    await supabase.auth.signOut();
    return { error: `${motivo} Pide al administrador que la complete.`, correo };
  }

  redirect(inicioDe({ direccion: perfil!.direccion, zona: perfil!.zona_slug }));
}

export async function cerrarSesion() {
  if (supabaseConfigurado()) {
    const supabase = await crearClienteSupabase();
    await supabase.auth.signOut();
  }
  redirect("/login");
}
