import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import logo from "@/media/logo.jpeg";
import { productosBajoMinimo } from "@/lib/inventario";
import { cerrarSesion } from "@/app/login/actions";
import { Icon } from "@/components/ui/icon";
import { NAV_ITEMS } from "@/lib/navigation";
import { ActiveNavList, NavList } from "./nav-links";
import { zonaVisible } from "@/lib/vista";
import { listarZonas } from "@/lib/zonas";
import { iconoDeZona } from "@/lib/zonas-formato";

/** Contenido del sidebar; lo comparten la columna fija y el menú móvil. */
export function SidebarContent() {
  return (
    <div className="flex h-full flex-col justify-between">
      <div className="flex flex-col gap-6 p-5">
        <Link href="/" className="flex items-center gap-3 px-1 py-1">
          <Image
            src={logo}
            alt=""
            width={48}
            height={48}
            loading="eager"
            className="h-12 w-12 shrink-0 rounded-full"
          />
          <span>
            <span className="block text-title-md tracking-tight text-primary">
              ÁNGELES
            </span>
            <span className="block text-label-sm text-on-surface-variant">
              Centro Médico Quirúrgico
            </span>
          </span>
        </Link>

        {/* usePathname puede suspender en rutas con params dinámicos. Mientras
            carga solo se ve Inicio: la cuenta de zona no ve módulos ajenos. */}
        <Suspense
          fallback={<NavList items={NAV_ITEMS.filter((item) => item.href === "/")} pathname={null} />}
        >
          <NavConAlertas />
        </Suspense>
      </div>

      <div className="border-t border-outline-variant/50 p-5">
        <form action={cerrarSesion}>
          <button
            type="submit"
            className="flex w-full items-center gap-3 rounded-control px-3 py-2.5 text-label-lg text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-error"
          >
            <Icon name="logout" className="text-[20px]" />
            Cerrar sesión
          </button>
        </form>
      </div>
    </div>
  );
}

export function Sidebar() {
  return (
    <aside className="sticky top-0 hidden h-dvh print:hidden! w-64 shrink-0 overflow-y-auto border-r border-outline-variant/60 bg-surface-container-lowest lg:block">
      <SidebarContent />
    </aside>
  );
}

/** El menú con el número de productos por debajo del mínimo. */
async function NavConAlertas() {
  // Sin sesión o sin migraciones, el menú se muestra sin contador
  const [alertas, zonaMenu, zonas] = await Promise.all([
    productosBajoMinimo().catch(() => []),
    zonaVisible(),
    listarZonas().catch(() => []),
  ]);
  const zones = zonas.map((z) => ({ slug: z.slug, name: z.nombre, icon: iconoDeZona(z.icono) }));
  return (
    <ActiveNavList
      items={NAV_ITEMS}
      badges={{ "/inventario": alertas.length }}
      zones={zones}
      zonaMenu={zonaMenu}
    />
  );
}
