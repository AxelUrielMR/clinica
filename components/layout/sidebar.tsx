import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import logo from "@/media/logo.jpeg";
import { stockAlertCount, zones } from "@/lib/dashboard-data";
import { NAV_ITEMS } from "@/lib/navigation";
import { ActiveNavList, NavList } from "./nav-links";
import { SessionSwitcher } from "./session-switcher";

/** Contenido del sidebar; lo comparten la columna fija y el menú móvil. */
export function SidebarContent() {
  const badges = { "/inventario": stockAlertCount };
  const sessionZones = zones.map(({ slug, name, manager }) => ({
    slug,
    name,
    manager,
  }));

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
          fallback={
            <NavList items={NAV_ITEMS} badges={badges} pathname={null} />
          }
        >
          <ActiveNavList
            items={NAV_ITEMS}
            badges={badges}
            zones={zones.map(({ slug, name, icon }) => ({ slug, name, icon }))}
          />
        </Suspense>
      </div>

      <div className="border-t border-outline-variant/50 p-5">
        <SessionSwitcher zones={sessionZones} />
      </div>
    </div>
  );
}

export function Sidebar() {
  return (
    <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 overflow-y-auto border-r border-outline-variant/60 bg-surface-container-lowest lg:block">
      <SidebarContent />
    </aside>
  );
}
