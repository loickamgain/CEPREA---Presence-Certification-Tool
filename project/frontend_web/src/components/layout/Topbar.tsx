import React from "react";
import { useAuth } from "../../auth/AuthProvider";
import { Badge } from "../ui/Badge";

export function Topbar() {
  const { user, role, signOut } = useAuth();
  console.assert(typeof signOut === "function", "[Topbar] signOut requis");

  const displayName = [user?.prenom, user?.nom].filter(Boolean).join(" ") || "Utilisateur";

  return (
    <header className="sticky top-4 z-10">
      <div className="surface-card topbar-card">
        <div>
          <div className="text-xs uppercase tracking-wide text-slate-500">CEPREA</div>
          <div className="text-lg font-semibold">Tableau de bord</div>
        </div>

        <div className="flex items-center gap-3">
          {/* User identity chip for quick scanning */}
          <div className="text-right">
            <div className="text-sm font-semibold">{displayName}</div>
            {role ? <Badge variant="neutral">{role}</Badge> : null}
          </div>

          <button onClick={signOut} className="btn btn-secondary">
            Déconnexion
          </button>
        </div>
      </div>
    </header>
  );
}
