import type { IconName } from "@/components/ui/icon";

export type NavItem = {
  href: string;
  label: string;
  icon: IconName;
  /**
   * Texto del buscador del topbar dentro de este módulo. Sin él, el módulo
   * no tiene buscador: la vista debe leer `?q=` para filtrar.
   */
  searchPlaceholder?: string;
};

export const NAV_ITEMS = [
  { href: "/", label: "Inicio", icon: "dashboard" },
  { href: "/zonas", label: "Zonas", icon: "domain" },
  {
    href: "/inventario",
    label: "Inventario",
    icon: "inventory_2",
    searchPlaceholder: "Buscar producto, código o categoría...",
  },
  {
    href: "/proveedores",
    label: "Proveedores",
    icon: "local_shipping",
  },
  {
    href: "/cirugias",
    label: "Cirugías",
    icon: "surgical",
    searchPlaceholder: "Buscar paciente, procedimiento o médico...",
  },
  {
    href: "/pacientes",
    label: "Pacientes",
    icon: "personal_injury",
    searchPlaceholder: "Buscar paciente, expediente o médico...",
  },
  {
    href: "/configuracion",
    label: "Configuración",
    icon: "settings",
  },
] as const satisfies readonly NavItem[];
