// src/pages/_placeholders.tsx
import React from "react";

/**
 * Composant générique de placeholder.
 * But: pouvoir avancer en parallèle (routing + layout) avant les appels API.
 */
export function PlaceholderPage(props: { title: string; apiHint?: string }) {
  const { title, apiHint } = props;

  // Assertions simples (dev only): évite des pages sans titre
  console.assert(typeof title === "string" && title.trim().length > 0, "title requis");

  return (
    <div className="rounded-2xl border bg-white p-6">
      <h1 className="text-xl font-semibold">{title}</h1>
      {apiHint ? (
        <p className="mt-2 text-sm text-slate-600">
          Endpoint backend à brancher: <code className="rounded bg-slate-50 px-2 py-1">{apiHint}</code>
        </p>
      ) : null}
      <p className="mt-4 text-slate-700">
        Page prête. Prochaine étape: connecter un client API + ajouter tableaux/filters/actions.
      </p>
    </div>
  );
}
