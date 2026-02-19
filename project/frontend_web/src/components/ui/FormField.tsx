import React from "react";

export function FormField(props: {
  label: string;
  children: React.ReactNode;
  hint?: string;
}) {
  const { label, children, hint } = props;
  console.assert(typeof label === "string" && label.trim().length > 0, "[FormField] label requis");
  return (
    <label className="form-field">
      {/* Regroupe label, champ et aide pour garder un espacement coherent */}
      <span className="form-label">{label}</span>
      <div>{children}</div>
      {hint ? <div className="form-hint">{hint}</div> : null}
    </label>
  );
}
