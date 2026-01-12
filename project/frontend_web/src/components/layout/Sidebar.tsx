import React from "react";
import { NavLink } from "react-router-dom";
import { useAuth } from "../../auth/AuthProvider";

const linkClass = ({ isActive }: any) =>
  `block rounded-lg px-3 py-2 text-sm ${isActive ? "bg-gray-900 text-white" : "text-gray-700 hover:bg-gray-100"}`;

export function Sidebar() {
  const { role } = useAuth();

  const common = [{ to: "/me", label: "Mon profil" }];

  const byRole: Record<string, { to: string; label: string }[]> = {
    ETUDIANT: [
      { to: "/student/sessions", label: "Mes sessions" },
      { to: "/student/presences", label: "Mes présences" },
      ...common,
    ],
    PROFESSEUR: [
      { to: "/professor/sessions", label: "Mes sessions" },
      { to: "/professor/stats", label: "Statistiques" },
      ...common,
    ],
    SECRETARIAT: [
      { to: "/secretariat/users", label: "Utilisateurs" },
      { to: "/secretariat/reports", label: "Rapports" },
      ...common,
    ],
    ADMIN: [
      { to: "/admin/users", label: "Gestion utilisateurs" },
      { to: "/admin/ues", label: "UE & affectations" },
      ...common,
    ],
  };

  const items = role ? byRole[role] ?? common : common;

  return (
    <aside className="sticky top-0 h-screen w-64 border-r bg-white p-4">
      <div className="mb-6 rounded-xl bg-gray-900 px-4 py-3 text-white">
        <div className="text-xs opacity-80">Projet</div>
        <div className="text-lg font-semibold">CEPREA</div>
      </div>

      <nav className="space-y-1">
        {items.map((it) => (
          <NavLink key={it.to} to={it.to} className={linkClass}>
            {it.label}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
