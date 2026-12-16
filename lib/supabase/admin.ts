import "server-only";
import { createClient } from "@supabase/supabase-js";

/** Está la llave secreta en el entorno (ver `.env.example`). */
export function adminConfigurado() {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY);
}

/**
 * Cliente con la llave secreta: se salta RLS y administra usuarios. Úsalo
 * solo en Server Actions, después de comprobar que la sesión es Dirección.
 */
export function crearClienteAdmin() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    throw new Error("Falta SUPABASE_SECRET_KEY en el entorno (.env.local y Vercel).");
  }
  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
