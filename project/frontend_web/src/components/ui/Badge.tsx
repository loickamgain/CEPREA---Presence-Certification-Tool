import React from "react";

type BadgeVariant = "default" | "success" | "warn" | "danger" | "neutral";

// Mappe les variantes vers les classes CSS pour des statuts cohérents.
const VARIANT_CLASS: Record<BadgeVariant, string> = {
  default: "badge",
  success: "badge badge-success",
  warn: "badge badge-warn",
  danger: "badge badge-danger",
  neutral: "badge badge-neutral",
};

export function Badge(props: {
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
}) {
  const { children, variant = "default", className } = props;
  console.assert(VARIANT_CLASS[variant] !== undefined, `[Badge] variant inconnu: ${String(variant)}`);

  return (
    <span className={`${VARIANT_CLASS[variant]} ${className ?? ""}`}>
      {children}
    </span>
  );
}
