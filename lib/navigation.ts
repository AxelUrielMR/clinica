import type { IconName } from "@/components/ui/icon";

export type NavItem = {
  href: string;
  label: string;
  icon: IconName;
  /** Texto del buscador del topbar dentro de este módulo. */
  searchPlaceholder?: string;
};

export const NAV_ITEMS = [
  { href: "/", label: "Inicio", icon: "dashboard" },
  { href: "/zonas", label: "Zonas", icon: "domain" },
  {
    href: "/vales",
    label: "Vales de insumos",
    icon: "receipt_long",
    searchPlaceholder: "Buscar vale, paciente o insumo...",
  },
  {
    href: "/inventario",
    label: "Inventario",
    icon: "inventory_2",
    searchPlaceholder: "Buscar producto, código o lote...",
  },
  {
    href: "/proveedores",
    label: "Proveedores",
    icon: "local_shipping",
    searchPlaceholder: "Buscar proveedor o insumo...",
  },
  {
    href: "/pacientes",
    label: "Pacientes",
    icon: "personal_injury",
    searchPlaceholder: "Buscar paciente por nombre o médico...",
  },
  {
    href: "/configuracion",
    label: "Configuración",
    icon: "settings",
    searchPlaceholder: "Buscar usuario o rol...",
  },
] as const satisfies readonly NavItem[];

export const DEFAULT_SEARCH_PLACEHOLDER = "Buscar paciente, insumo o folio...";
