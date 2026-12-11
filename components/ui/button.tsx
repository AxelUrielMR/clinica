import type { ComponentProps } from "react";
import Link from "next/link";
import { Icon, type IconName } from "./icon";

const BASE =
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-control px-4 py-2.5 text-label-lg transition-colors";

const VARIANTS = {
  primary: "bg-primary text-on-primary shadow-sm hover:bg-secondary",
  secondary:
    "border border-outline-variant bg-surface-container-lowest text-primary hover:bg-surface-container-low",
};

type StyleProps = {
  variant?: keyof typeof VARIANTS;
  /** Ícono antes del texto. */
  icon?: IconName;
  /** Ícono después del texto. */
  trailingIcon?: IconName;
};

function content(
  children: React.ReactNode,
  { icon, trailingIcon }: StyleProps,
) {
  return (
    <>
      {icon ? <Icon name={icon} className="text-[18px]" /> : null}
      {children}
      {trailingIcon ? (
        <Icon name={trailingIcon} className="text-[18px]" />
      ) : null}
    </>
  );
}

export function Button({
  variant = "primary",
  icon,
  trailingIcon,
  className = "",
  children,
  ...props
}: ComponentProps<"button"> & StyleProps) {
  return (
    <button
      type="button"
      className={`${BASE} ${VARIANTS[variant]} ${className}`}
      {...props}
    >
      {content(children, { icon, trailingIcon })}
    </button>
  );
}

/** Enlace con apariencia de botón, para acciones que navegan. */
export function ButtonLink({
  variant = "primary",
  icon,
  trailingIcon,
  className = "",
  children,
  ...props
}: ComponentProps<typeof Link> & StyleProps) {
  return (
    <Link className={`${BASE} ${VARIANTS[variant]} ${className}`} {...props}>
      {content(children, { icon, trailingIcon })}
    </Link>
  );
}
