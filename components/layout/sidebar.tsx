import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import logo from "@/media/logo.jpeg";
import { zones } from "@/lib/dashboard-data";
import { productosBajoMinimo } from "@/lib/inventario";
import type { IconName } from "@/components/ui/icon";
import { NAV_ITEMS } from "@/lib/navigation";
import { ActiveNavList, NavList } from "./nav-links";
import { zonaVisible } from "@/lib/vista";
import { VistaSidebar } from "./cuenta";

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

        {/* usePathname puede suspender en rutas con params dinámicos */}
        <Suspense
          fallback={<NavList items={NAV_ITEMS} pathname={null} />}
        >
          <NavConAlertas
            zones={zones.map(({ slug, name, icon }) => ({ slug, name, icon }))}
          />
        </Suspense>
      </div>

      {/* Lee la sesión: va dentro de Suspense */}
      <Suspense fallback={null}>
        <VistaSidebar />
      </Suspense>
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
async function NavConAlertas({
  zones,
}: {
  zones: { slug: string; name: string; icon: IconName }[];
}) {
  // Sin sesión o sin migraciones, el menú se muestra sin contador
  const [alertas, zonaMenu] = await Promise.all([
    productosBajoMinimo().catch(() => []),
    zonaVisible(),
  ]);
  return (
    <ActiveNavList
      items={NAV_ITEMS}
      badges={{ "/inventario": alertas.length }}
      zones={zones}
      zonaMenu={zonaMenu}
    />
  );
}
