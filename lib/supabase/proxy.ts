import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/** Rutas a las que se entra sin sesión. */
const RUTAS_PUBLICAS = ["/login"];

/**
 * Renueva la sesión de Supabase en cada petición y manda a /login a quien
 * no la tenga. Es solo la revisión rápida: cada página y Server Action
 * vuelve a verificar con `lib/auth.ts`.
 *
 * Para activarla, crea `proxy.ts` en la raíz con:
 *
 *   import type { NextRequest } from "next/server";
 *   import { actualizarSesion } from "@/lib/supabase/proxy";
 *   export function proxy(request: NextRequest) {
 *     return actualizarSesion(request);
 *   }
 *   export const config = {
 *     matcher: ["/((?!_next/static|_next/image|icon|apple-icon|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
 *   };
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
  const conSesion = Boolean(data?.claims);

  const { pathname } = request.nextUrl;
  const publica = RUTAS_PUBLICAS.some(
    (ruta) => pathname === ruta || pathname.startsWith(`${ruta}/`),
  );

  if (!conSesion && !publica) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return response;
}
