/**
 * Íconos Material Symbols (Outlined). La fuente se pide a Google Fonts
 * recortada a esta lista, así que un ícono nuevo debe agregarse aquí
 * para que se dibuje.
 */
export const ICON_NAMES = [
  "add",
  "arrow_back",
  "arrow_forward",
  "bed",
  "block",
  "cancel",
  "check_circle",
  "chevron_right",
  "child_care",
  "close",
  "construction",
  "dashboard",
  "delete",
  "domain",
  "download",
  "edit",
  "emergency",
  "event",
  "expand_more",
  "folder_open",
  "group",
  "healing",
  "inventory_2",
  "key",
  "local_hospital",
  "local_shipping",
  "location_on",
  "lock_open",
  "logout",
  "medical_services",
  "medication",
  "menu",
  "monitor_heart",
  "notifications",
  "person_add",
  "personal_injury",
  "play_arrow",
  "print",
  "receipt_long",
  "save",
  "savings",
  "schedule",
  "science",
  "search",
  "send",
  "settings",
  "star",
  "stethoscope",
  "stop_circle",
  "surgical",
  "swap_horiz",
  "tune",
  "upload",
  "vaccines",
  "verified",
  "warning",
] as const;

export type IconName = (typeof ICON_NAMES)[number];

/** Google Fonts exige los nombres en orden alfabético. */
export const ICON_FONT_HREF =
  "https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1" +
  `&icon_names=${[...ICON_NAMES].sort().join(",")}&display=block`;

export function Icon({
  name,
  filled = false,
  className = "text-[20px]",
}: {
  name: IconName;
  filled?: boolean;
  /** El tamaño se controla con font-size, p. ej. `text-[18px]`. */
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`icon-symbol ${className}`}
      style={filled ? { fontVariationSettings: "'FILL' 1" } : undefined}
    >
      {name}
    </span>
  );
}
