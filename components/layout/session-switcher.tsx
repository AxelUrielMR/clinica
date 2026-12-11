"use client";

import { useRouter } from "next/navigation";
import { Icon, type IconName } from "@/components/ui/icon";
import { setSessionZone, useSessionZone } from "@/lib/session-store";

type SessionZone = { slug: string; name: string; manager: string };
type ChipZone = { slug: string; name: string; icon: IconName };

/** Selector "Iniciar sesión como" al pie del sidebar. */
export function SessionSwitcher({ zones }: { zones: SessionZone[] }) {
  const router = useRouter();
  const current = useSessionZone();
  // Una zona guardada que ya no existe cuenta como Dirección
  const value = zones.some((zone) => zone.slug === current) ? current : "";

  return (
    <label className="flex flex-col gap-1.5 text-label-md text-on-surface-variant">
      Iniciar sesión como
      <div className="relative">
        <select
          value={value}
          onChange={(event) => {
            const slug = event.target.value;
            setSessionZone(slug);
            router.push(slug ? `/zonas/${slug}` : "/");
          }}
          className="w-full cursor-pointer appearance-none truncate rounded-control border border-outline-variant bg-surface-container-lowest py-2 pr-8 pl-3 text-label-md text-on-surface outline-none focus:border-primary"
        >
          <option value="">Dirección (todas las zonas)</option>
          {zones.map((zone) => (
            <option key={zone.slug} value={zone.slug}>
              {zone.name}
            </option>
          ))}
        </select>
        <Icon
          name="expand_more"
          className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[18px] text-on-surface-variant"
        />
      </div>
    </label>
  );
}

/** Cuenta del topbar: la zona en sesión o la Dirección (todas las zonas). */
export function SessionUserChip({ zones }: { zones: ChipZone[] }) {
  const current = useSessionZone();
  const zone = zones.find((z) => z.slug === current);
  const account = zone
    ? { name: zone.name, detail: "Zona", icon: zone.icon }
    : { name: "Dirección", detail: "Todas las zonas", icon: "domain" as const };

  return (
    <div className="flex min-w-0 items-center gap-2.5 border-l border-outline-variant/60 pl-2">
      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary">
        <Icon name={account.icon} className="text-[18px]" />
      </span>
      <div className="hidden min-w-0 md:block">
        <p className="max-w-56 truncate text-label-md text-on-surface">
          {account.name}
        </p>
        <p className="max-w-56 truncate text-label-sm text-on-surface-variant">
          {account.detail}
        </p>
      </div>
    </div>
  );
}
