import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "./AuthProvider";
import { Role } from "../api/auth";

function FullPageLoader() {
  return <div className="p-6">Chargement…</div>;
}

/**
 * Guard d'authentification:
 * - attend la fin du chargement (/me)
 * - si pas de token => redirige /login
 */
export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { token, loading } = useAuth();
  const location = useLocation();

  if (loading) return <FullPageLoader />;

  // Assert: en sortie de loading, on doit être stable
  console.assert(loading === false, "[RequireAuth] loading devrait être false ici.");

  if (!token) {
    // On garde "from" pour pouvoir revenir après login
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return <>{children}</>;
}

/**
 * Guard de rôle:
 * - impose que role ∈ allowed
 * - sinon => /403
 */
export function RequireRole({
  allowed,
  children,
}: {
  allowed: Role[];
  children: React.ReactNode;
}) {
  const { role, loading } = useAuth();

  if (loading) return <FullPageLoader />;

  console.assert(Array.isArray(allowed) && allowed.length > 0, "[RequireRole] allowed doit contenir au moins un rôle.");

  if (!role || !allowed.includes(role)) {
    return <Navigate to="/forbidden" replace />;
  }

  return <>{children}</>;
}
