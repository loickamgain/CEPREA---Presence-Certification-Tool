import React from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../../auth/AuthProvider";
import { Role } from "../../api/auth";
import { dashboardPathForRole } from "../../auth/role";
import { PATHS } from "../../router/paths";

/**
 * Convention UI (doit matcher le backend).
 * Le backend renvoie exactement ces chemins dans dashboard_path. :contentReference[oaicite:3]{index=3}
 */
function dashboardForRole(role: Role): string {
  return dashboardPathForRole(role);
}

export default function HomeRedirect() {
  const { token, role, loading } = useAuth();

  if (loading) return <div className="p-6">Chargement…</div>;

  // Non connecté => login
  if (!token) return <Navigate to={PATHS.public.login} replace />;

  // État incohérent: connecté mais role absent => profil (ou logout)
  console.assert(role !== null, "[HomeRedirect] token présent mais role null.");
  if (!role) return <Navigate to={PATHS.common.profile} replace />;

  // Redirection vers le dashboard standardisé
  const target = dashboardForRole(role);
  console.assert(
    target.startsWith("/dashboard/"),
    `[HomeRedirect] target invalide: ${target}`
  );

  return <Navigate to={target} replace />;
}
