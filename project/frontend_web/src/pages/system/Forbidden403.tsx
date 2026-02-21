import React from "react";
import { Link } from "react-router-dom";
import { PATHS } from "../../router/paths";

export default function Forbidden403() {
  return (
    <div className="p-6">
      <div className="mx-auto max-w-lg rounded-2xl border bg-white p-6">
        <h1 className="text-xl font-semibold">403 — Accès refusé</h1>
        <p className="mt-2 text-sm text-slate-600">
          Vous n’avez pas les permissions nécessaires pour accéder à cette page.
        </p>

        <div className="mt-4 flex gap-2">
          <Link className="rounded-xl border px-4 py-2 text-sm" to={PATHS.public.home}>
            Retour à l’accueil
          </Link>
          <Link className="rounded-xl border px-4 py-2 text-sm" to={PATHS.common.profile}>
            Voir mon profil
          </Link>
        </div>
      </div>
    </div>
  );
}
