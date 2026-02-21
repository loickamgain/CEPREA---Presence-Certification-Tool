import React from "react";

export function Table(props: {
  caption?: string;
  children: React.ReactNode;
  className?: string;
}) {
  const { caption, children, className } = props;

  return (
    <div className={`surface-card table-wrap ${className ?? ""}`}>
      <table className="min-w-full text-sm">
        {caption ? <caption className="px-3 py-2 text-left text-xs text-slate-500">{caption}</caption> : null}
        {children}
      </table>
    </div>
  );
}
