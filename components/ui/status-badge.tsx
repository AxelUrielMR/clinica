import type { ReactNode } from "react";

const TONES = {
  error: {
    pill: "bg-error-container text-on-error-container",
    dot: "bg-error",
  },
  warning: {
    pill: "bg-warning-container text-on-warning-container",
    dot: "bg-warning",
  },
  success: {
    pill: "bg-success-container text-on-success-container",
    dot: "bg-success",
  },
  info: {
    pill: "bg-primary-container text-on-primary-container",
    dot: "bg-primary",
  },
  neutral: {
    pill: "bg-surface-container text-on-surface-variant",
    dot: "bg-outline",
  },
};

export type BadgeTone = keyof typeof TONES;

export function StatusBadge({
  tone,
  compact = false,
  children,
}: {
  tone: BadgeTone;
  /** Versión más baja, para filas de tablas y listas. */
  compact?: boolean;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 text-label-md ${compact ? "py-0.5" : "py-1"} ${TONES[tone].pill}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${TONES[tone].dot}`}
        aria-hidden="true"
      />
      {children}
    </span>
  );
}
