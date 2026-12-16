import { Icon, type IconName } from "@/components/ui/icon";
import { getSesion } from "@/lib/auth";
import { zones } from "@/lib/dashboard-data";

/**
 * Cuenta del topbar: la de la sesión. Para ver otra zona hay que salir y
 * entrar con su cuenta.
 */
export async function CuentaChip() {
  const sesion = await getSesion();
  if (!sesion) return null;

  let cuenta: { nombre: string; detalle: string; icon: IconName };
  if (sesion.direccion) {
    cuenta = { nombre: sesion.nombre, detalle: "Dirección · todas las zonas", icon: "domain" };
  } else {
    const zona = zones.find((z) => z.slug === sesion.zona);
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
