import React from "react";
import { useAuth } from "../../auth/AuthProvider";
import { AccountMenu } from "./AccountMenu";

export function AdminTopbar() {
  const { user } = useAuth();
  const displayName = [user?.prenom, user?.nom].filter(Boolean).join(" ") || "Administrateur";

  return (
    <header className="sticky top-4 z-10">
      <div className="surface-card topbar-card">
        <div>
          <div className="text-xs uppercase tracking-wide text-slate-500">CEPREA - Administration</div>
          <div className="text-lg font-semibold">Bienvenue, {displayName}</div>
        </div>
        <AccountMenu />
      </div>
    </header>
  );
}
