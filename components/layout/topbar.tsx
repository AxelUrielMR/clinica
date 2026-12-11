import { Suspense } from "react";
import { Icon } from "@/components/ui/icon";
import { unreadNotifications, zones } from "@/lib/dashboard-data";
import { MobileNav } from "./mobile-nav";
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

        <button
          type="button"
          aria-label={`Notificaciones, ${unreadNotifications} sin leer`}
          className="relative inline-flex h-9 w-9 items-center justify-center rounded-control text-on-surface-variant transition-colors hover:bg-surface-container-low"
        >
          <Icon name="notifications" />
          {unreadNotifications > 0 ? (
            <span
              className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-error"
              aria-hidden="true"
            />
          ) : null}
        </button>

        <SessionUserChip
          zones={zones.map(({ slug, name, icon }) => ({ slug, name, icon }))}
        />
      </div>
    </header>
  );
}
