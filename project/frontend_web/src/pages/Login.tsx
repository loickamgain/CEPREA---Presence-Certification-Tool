import React, { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { useAuth } from "../auth/AuthProvider";

type LocationState = {
  from?: string;
};

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state || {}) as LocationState;

  const { signIn } = useAuth();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");

  const loginMutation = useMutation({
    mutationFn: async () => {
      console.assert(identifier.trim().length > 0, "[Login] identifier requis");
      console.assert(password.length > 0, "[Login] password requis");

      // signIn appelle backend + stocke token + récupère /me.
      return await signIn(identifier.trim(), password);
    },
    onSuccess: ({ dashboard_path }) => {
      // Assert: le backend doit renvoyer un chemin valide
      console.assert(
        typeof dashboard_path === "string" && dashboard_path.startsWith("/"),
        `[Login] dashboard_path invalide: ${String(dashboard_path)}`
      );

      // Si l'utilisateur a été redirigé vers /login depuis une page protégée,
      // on revient à "from". Sinon on va au dashboard fourni par le backend.
      const target = state.from && state.from.startsWith("/") ? state.from : dashboard_path;

      console.assert(typeof target === "string" && target.startsWith("/"), `[Login] target invalide: ${String(target)}`);
      navigate(target, { replace: true });
    },
  });

  return (
    <div className="min-h-screen">
      <div className="mx-auto flex min-h-screen max-w-md items-center p-6">
        <div className="surface-card w-full p-8">
          <div className="mb-5">
            <span className="chip">CEPREA</span>
          </div>
          <h1 className="text-2xl font-semibold">Connexion</h1>
          <p className="mt-2 text-sm text-slate-600">Connecte-toi avec ton identifiant CEPREA.</p>

          <form
            className="mt-6 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              loginMutation.mutate();
            }}
          >
            <div>
              <label className="text-sm font-medium">Identifiant</label>
              <input
                className="mt-1 w-full"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="matricule ou email"
                autoComplete="username"
              />
            </div>

            <div>
              <label className="text-sm font-medium">Mot de passe</label>
              <input
                className="mt-1 w-full"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                type="password"
                autoComplete="current-password"
              />
            </div>

            {loginMutation.isError ? (
              <div className="surface-soft border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                Identifiants invalides ou serveur indisponible.
              </div>
            ) : null}

            <button
              type="submit"
              disabled={loginMutation.isPending}
              className="btn btn-primary w-full"
            >
              {loginMutation.isPending ? "Connexion..." : "Se connecter"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
