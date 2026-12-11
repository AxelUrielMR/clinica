import { Fragment, type ReactNode } from "react";
import Link from "next/link";
import { Icon } from "@/components/ui/icon";

export type Breadcrumb = { label: string; href?: string };

/** Ruta de navegación + título de la vista + acciones contextuales. */
export function PageHeader({
  breadcrumbs,
  title,
  titleAddon,
  actions,
}: {
  /** El último elemento es la vista actual; los que llevan `href` son enlaces. */
  breadcrumbs: Breadcrumb[];
  title: string;
  /** Contenido junto al título, p. ej. una insignia de estado. */
  titleAddon?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
      <div className="flex flex-col gap-1">
        <nav
          aria-label="Ruta de navegación"
          className="flex flex-wrap items-center gap-1.5 text-label-md text-on-surface-variant"
        >
          {breadcrumbs.map((crumb, index) => {
            const isCurrent = index === breadcrumbs.length - 1;
            return (
              <Fragment key={crumb.label}>
                {index > 0 ? (
                  <Icon name="chevron_right" className="text-[14px]" />
                ) : null}
                {crumb.href && !isCurrent ? (
                  <Link href={crumb.href} className="hover:text-primary">
                    {crumb.label}
                  </Link>
                ) : (
                  <span
                    className={isCurrent ? "text-primary" : undefined}
                    aria-current={isCurrent ? "page" : undefined}
                  >
                    {crumb.label}
                  </span>
                )}
              </Fragment>
            );
          })}
        </nav>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-headline-lg text-on-surface">{title}</h1>
          {titleAddon}
        </div>
      </div>
      {actions ? (
        <div className="flex flex-wrap items-center gap-3">{actions}</div>
      ) : null}
    </div>
  );
}
