import React from "react";
import { useAuth } from "../../auth/AuthProvider";

export function Topbar() {
  const { user, role, signOut } = useAuth();

  return (
    <header className="sticky top-0 z-10 border-b bg-white/80 backdrop-blur">
      <div className="flex items-center justify-between px-6 py-3">
        <div>
          <div className="text-sm text-gray-500">CEPREA</div>
          <div className="text-base font-semibold">Tableau de bord</div>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <div className="text-sm font-medium">{user?.prenom} {user?.nom}</div>
            <div className="text-xs text-gray-500">{role}</div>
          </div>

          <button
            onClick={signOut}
            className="rounded-lg border bg-white px-3 py-2 text-sm hover:bg-gray-50"
          >
            Déconnexion
          </button>
        </div>
      </div>
    </header>
  );
}
