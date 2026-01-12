import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";

export default function Login() {
  const nav = useNavigate();
  const { signIn } = useAuth();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      const { dashboard_path } = await signIn(identifier, password);
      nav(dashboard_path, { replace: true });
    } catch (e: any) {
      setErr(e?.response?.data?.detail ?? "Connexion impossible.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="mx-auto flex min-h-screen max-w-7xl items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl border bg-white p-6 shadow-sm">
          <div className="mb-6">
            <div className="text-sm text-gray-500">CEPREA</div>
            <h1 className="text-2xl font-semibold">Connexion</h1>
            <p className="mt-1 text-sm text-gray-600">
              Utilisez votre matricule ou email.
            </p>
          </div>

          {err && <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{err}</div>}

          <form className="space-y-4" onSubmit={onSubmit}>
            <div>
              <label className="mb-1 block text-sm font-medium">Identifiant</label>
              <input
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="w-full rounded-lg border px-3 py-2 outline-none focus:ring"
                placeholder="matricule ou email"
                autoComplete="username"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">Mot de passe</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border px-3 py-2 outline-none focus:ring"
                placeholder="••••••••"
                autoComplete="current-password"
              />
            </div>

            <button
              disabled={busy}
              className="w-full rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50"
            >
              {busy ? "Connexion…" : "Se connecter"}
            </button>
          </form>

          <div className="mt-6 text-xs text-gray-500">
            En cas de problème, contactez le secrétariat.
          </div>
        </div>
      </div>
    </div>
  );
}
