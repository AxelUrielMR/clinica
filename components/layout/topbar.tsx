import { Suspense } from "react";
import { Icon } from "@/components/ui/icon";
import { zones } from "@/lib/dashboard-data";
import { MobileNav } from "./mobile-nav";
import { Notificaciones } from "./notificaciones";
import { BotonCampana } from "./notificaciones-menu";
import { SessionUserChip } from "./session-switcher";
import { SidebarContent } from "./sidebar";
import {
  BackLinkOr,
  GlobalSearch,
  ModuleRootOnly,
  SearchField,
} from "./topbar-context";

export function Topbar() {
  const zoneSelector = (
    <div className="relative hidden items-center gap-2 rounded-control border border-outline-variant/60 bg-surface-container-low py-1.5 pr-2 pl-3 sm:flex">
      <Icon name="location_on" className="text-[16px] text-primary" />
      <select
        aria-label="Selector de zona activa"
        defaultValue=""
        className="max-w-48 cursor-pointer appearance-none truncate bg-transparent pr-5 text-label-md text-on-surface outline-none"
      >
        <option value="">Zona: Todas las zonas</option>
        {zones.map((zone) => (
          <option key={zone.slug} value={zone.slug}>
            Zona: {zone.name}
          </option>
        ))}
      </select>
      <Icon
        name="expand_more"
        className="pointer-events-none absolute right-2 text-[16px] text-on-surface-variant"
      />
    </div>
  );

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-outline-variant/60 bg-surface-container-lowest px-5 lg:px-7">
      <div className="flex max-w-md flex-1 items-center gap-3">
        <MobileNav>
          <SidebarContent />
        </MobileNav>
        {/* Las vistas de detalle cambian el buscador por "Volver a…" y
            ocultan el selector de zona. usePathname puede suspender. */}
        <Suspense fallback={<SearchField />}>
          <BackLinkOr>
            <GlobalSearch />
          </BackLinkOr>
        </Suspense>
      </div>

      <div className="flex items-center gap-3">
        <Suspense fallback={zoneSelector}>
          <ModuleRootOnly>{zoneSelector}</ModuleRootOnly>
        </Suspense>

        {/* Lee la sesión: va dentro de Suspense */}
        <Suspense fallback={<BotonCampana total={0} />}>
          <Notificaciones />
        </Suspense>

        <SessionUserChip
          zones={zones.map(({ slug, name, icon }) => ({ slug, name, icon }))}
        />
      </div>
    </header>
  );
}
