import { Suspense } from "react";
import { MobileNav } from "./mobile-nav";
import { Notificaciones } from "./notificaciones";
import { BotonCampana } from "./notificaciones-menu";
import { CuentaChip, VistaTopbar } from "./cuenta";
import { SidebarContent } from "./sidebar";
import {
  BackLinkOr,
  GlobalSearch,
  ModuleRootOnly,
  SearchField,
} from "./topbar-context";

export function Topbar() {
  return (
    <header className="sticky top-0 z-20 flex print:hidden h-16 items-center justify-between gap-4 border-b border-outline-variant/60 bg-surface-container-lowest px-5 lg:px-7">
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
        {/* Solo Dirección: elige qué zona ver */}
        <Suspense fallback={null}>
          <ModuleRootOnly>
            <VistaTopbar />
          </ModuleRootOnly>
        </Suspense>

        {/* Lee la sesión: va dentro de Suspense */}
        <Suspense fallback={<BotonCampana total={0} />}>
          <Notificaciones />
        </Suspense>

        <Suspense fallback={null}>
          <CuentaChip />
        </Suspense>
      </div>
    </header>
  );
}
