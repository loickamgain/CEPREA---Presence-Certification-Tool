import React from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../../auth/AuthProvider";
import { Role } from "../../api/auth";

/**
 * Convention UI (doit matcher le backend).
 * Le backend renvoie exactement ces chemins dans dashboard_path. :contentReference[oaicite:3]{index=3}
 */
function dashboardForRole(role: Role): string {
  switch (role) {
    case "ETUDIANT":
      return "/dashboard/student";
    case "PROFESSEUR":
      return "/dashboard/professor";
    case "SECRETARIAT":
      return "/dashboard/secretariat";
    case "ADMIN":
      return "/dashboard/admin";
    default: {
      // Exhaustivité : si Role évolue et qu’on oublie un cas, on veut le voir.
      const _exhaustive: never = role;
      throw new Error(`Rôle non géré: ${String(_exhaustive)}`);
    }
  }
}

export default function HomeRedirect() {
  const { token, role, loading } = useAuth();

  if (loading) return <div className="p-6">Chargement…</div>;

  // Non connecté => login
  if (!token) return <Navigate to="/login" replace />;

  // État incohérent: connecté mais role absent => profil (ou logout)
  console.assert(role !== null, "[HomeRedirect] token présent mais role null.");
  if (!role) return <Navigate to="/me" replace />;

  // Redirection vers le dashboard standardisé
  const target = dashboardForRole(role);
  console.assert(
    target.startsWith("/dashboard/"),
    `[HomeRedirect] target invalide: ${target}`
  );

  return <Navigate to={target} replace />;
}
