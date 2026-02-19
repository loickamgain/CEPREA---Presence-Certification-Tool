import React from "react";

export function Section(props: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  const { title, description, actions, children, className } = props;
  console.assert(typeof title === "string" && title.trim().length > 0, "[Section] title requis");
  console.assert(children !== undefined, "[Section] children requis");

  return (
    <section className={`surface-card fade-up p-8 ${className ?? ""}`}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold">{title}</h2>
          {description ? <p className="text-sm text-slate-600">{description}</p> : null}
        </div>
        {/* Les actions restent à droite pour une lecture rapide */}
        {actions ? <div className="shrink-0">{actions}</div> : null}
      </div>
      <div className="mt-6">{children}</div>
    </section>
  );
}
