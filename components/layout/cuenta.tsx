import { Icon, type IconName } from "@/components/ui/icon";
import { getSesion } from "@/lib/auth";
import { zones } from "@/lib/dashboard-data";
import { getVista } from "@/lib/vista";
import { SelectorVista, SelectorVistaCompacto } from "./session-switcher";

const ZONAS_VISTA = zones.map(({ slug, name }) => ({ slug, name }));

/** Pie del sidebar: el "Ver como" de Dirección; las zonas no lo tienen. */
export async function VistaSidebar() {
  const sesion = await getSesion();
  if (!sesion?.direccion) return null;
  const vista = await getVista();
  return (
    <div className="border-t border-outline-variant/50 p-5">
      <SelectorVista zones={ZONAS_VISTA} actual={vista ?? ""} />
    </div>
  );
}

/** Selector de zona del topbar, solo para Dirección. */
export async function VistaTopbar() {
  const sesion = await getSesion();
  if (!sesion?.direccion) return null;
  const vista = await getVista();
  return <SelectorVistaCompacto zones={ZONAS_VISTA} actual={vista ?? ""} />;
}

/** Cuenta del topbar: la de la sesión real, y la vista si es Dirección. */
export async function CuentaChip() {
  const sesion = await getSesion();
  if (!sesion) return null;

  const zonaDe = (slug: string | null) => zones.find((z) => z.slug === slug);
  let cuenta: { nombre: string; detalle: string; icon: IconName };
  if (sesion.direccion) {
    const vista = zonaDe(await getVista());
    cuenta = {
      nombre: sesion.nombre,
      detalle: vista ? `Dirección · viendo ${vista.shortName}` : "Dirección · todas las zonas",
      icon: "domain",
    };
  } else {
    const zona = zonaDe(sesion.zona);
    cuenta = { nombre: sesion.nombre, detalle: zona?.name ?? "Zona", icon: zona?.icon ?? "domain" };
  }

  return (
    <div className="flex min-w-0 items-center gap-2.5 border-l border-outline-variant/60 pl-2">
      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary">
        <Icon name={cuenta.icon} className="text-[18px]" />
      </span>
      <div className="hidden min-w-0 md:block">
        <p className="max-w-56 truncate text-label-md text-on-surface">{cuenta.nombre}</p>
        <p className="max-w-56 truncate text-label-sm text-on-surface-variant">
          {cuenta.detalle}
        </p>
      </div>
    </div>
  );
}
