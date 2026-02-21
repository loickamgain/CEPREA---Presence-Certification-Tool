import React from "react";

export function PageHeader(props: {
  title: string;
  kicker?: string;
  subtitle?: string;
  actions?: React.ReactNode;
  className?: string;
}) {
  const { title, kicker, subtitle, actions, className } = props;

  return (
    <div className={`page-header ${className ?? ""}`}>
      <div>
        {kicker ? <div className="page-kicker">{kicker}</div> : null}
        <div className="page-header-title">{title}</div>
        {subtitle ? <div className="page-header-subtitle">{subtitle}</div> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-3">{actions}</div> : null}
    </div>
  );
}
