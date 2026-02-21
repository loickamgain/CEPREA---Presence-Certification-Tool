import React from "react";
import { Link } from "react-router-dom";
import { PATHS } from "../../router/paths";

export default function NotFound404() {
  return (
    <div className="p-6">
      <div className="mx-auto max-w-lg rounded-2xl border bg-white p-6">
        <h1 className="text-xl font-semibold">404 — Page introuvable</h1>
        <p className="mt-2 text-sm text-slate-600">
          L’URL demandée n’existe pas ou a été déplacée.
        </p>

        <div className="mt-4">
          <Link className="rounded-xl border px-4 py-2 text-sm" to={PATHS.public.home}>
            Retour à l’accueil
          </Link>
        </div>
      </div>
    </div>
  );
}
