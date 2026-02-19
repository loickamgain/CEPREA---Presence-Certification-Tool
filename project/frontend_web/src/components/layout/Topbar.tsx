import React from "react";
import { useAuth } from "../../auth/AuthProvider";
import { Badge } from "../ui/Badge";

export function Topbar() {
  const { user, role, signOut } = useAuth();
  console.assert(typeof signOut === "function", "[Topbar] signOut requis");

  const displayName = [user?.prenom, user?.nom].filter(Boolean).join(" ") || "Utilisateur";
  const initials = displayName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  return (
    <header className="sticky top-4 z-10">
      <div className="surface-card topbar-card">
        <div>
          <div className="text-xs uppercase tracking-wide text-slate-500">CEPREA</div>
          <div className="text-lg font-semibold">Tableau de bord</div>
        </div>

        <div className="flex items-center gap-3">
          {/* Identité utilisateur + rôle */}
          <div className="text-right">
            <div className="text-sm font-semibold">{displayName}</div>
            {role ? <Badge variant="neutral">{role}</Badge> : null}
          </div>

          <div className="avatar" title={displayName}>
            {user?.photo_url ? <img src={user.photo_url} alt={displayName} /> : initials}
          </div>

          <button onClick={signOut} className="btn btn-secondary">
            Déconnexion
          </button>
        </div>
      </div>
    </header>
  );
}
