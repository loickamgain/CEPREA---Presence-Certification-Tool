import React from "react";

export function FormField(props: {
  label: string;
  children: React.ReactNode;
  hint?: string;
}) {
  const { label, children, hint } = props;
  console.assert(typeof label === "string" && label.trim().length > 0, "[FormField] label requis");
  return (
    <label className="block text-sm">
      {/* Label + hint wrapper for consistent spacing */}
      <span className="font-medium">{label}</span>
      <div className="mt-1">{children}</div>
      {hint ? <div className="mt-1 text-xs text-slate-500">{hint}</div> : null}
    </label>
  );
}
