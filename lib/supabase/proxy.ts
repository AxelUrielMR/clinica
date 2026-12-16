import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { zonaPuedeAbrir } from "@/lib/acceso";

/** Rutas a las que se entra sin sesión. */
const RUTAS_PUBLICAS = ["/login"];

/**
 * Renueva la sesión de Supabase en cada petición, manda a /login a quien no
 * la tenga, manda al inicio de su cuenta a quien ya la tiene y regresa a su
 * zona a una cuenta de zona que abre una ruta ajena. Es solo la revisión
 * rápida: cada página y Server Action vuelve a verificar con
 * `lib/auth.ts`. Se activa desde `proxy.ts` en la raíz.
 */
export async function actualizarSesion(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
          for (const [key, value] of Object.entries(headers ?? {})) {
            response.headers.set(key, value);
          }
        },
      },
    },
  );

  // No poner código entre crear el cliente y esta llamada: es la que renueva
  // el token y escribe las cookies.
  const { data } = await supabase.auth.getClaims();
  const id = data?.claims?.sub;

  const { pathname } = request.nextUrl;
  const publica = RUTAS_PUBLICAS.some(
    (ruta) => pathname === ruta || pathname.startsWith(`${ruta}/`),
  );

  if (!id) {
    return publica ? response : redirigir(request, response, "/login");
  }

  const { data: perfil } = await supabase
    .from("perfiles")
    .select("direccion, zona_slug, activo")
    .eq("id", id)
    .maybeSingle<{ direccion: boolean; zona_slug: string | null; activo: boolean }>();

  // Cuenta sin acceso: las páginas la mandan a /login, donde ve el motivo
  if (!perfil?.activo || (!perfil.direccion && !perfil.zona_slug)) return response;

  const inicio = perfil.direccion ? "/" : `/zonas/${perfil.zona_slug}`;

  // Con sesión, /login y / llevan al inicio de la cuenta: Dirección al
  // resumen general, cada zona a su zona.
  if (pathname === "/login" || pathname === "/") {
    return pathname === inicio ? response : redirigir(request, response, inicio);
  }

  // Una cuenta de zona no abre otras zonas ni módulos de Dirección
  if (!perfil.direccion && !zonaPuedeAbrir(perfil.zona_slug!, pathname)) {
    return redirigir(request, response, inicio);
  }

  return response;
}

/** Redirige conservando las cookies de sesión que se acaban de renovar. */
function redirigir(request: NextRequest, response: NextResponse, destino: string) {
  const url = request.nextUrl.clone();
  url.pathname = destino;
  url.search = "";
  const redireccion = NextResponse.redirect(url);
  for (const cookie of response.cookies.getAll()) {
    redireccion.cookies.set(cookie);
  }
  return redireccion;
}
