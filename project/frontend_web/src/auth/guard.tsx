import React from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "./AuthProvider";

export function RequireAuth({ children }: { children: JSX.Element }) {
  const { token, loading } = useAuth();
  if (loading) return <div className="p-6">Chargement…</div>;
  if (!token) return <Navigate to="/login" replace />;
  return children;
}

export function RequireRole({ allowed, children }: { allowed: string[]; children: JSX.Element }) {
  const { role, loading } = useAuth();
  if (loading) return <div className="p-6">Chargement…</div>;
  if (!role || !allowed.includes(role)) return <Navigate to="/forbidden" replace />;
  return children;
}
