import React, { useEffect, useState } from "react";
import axios from "axios";
import { useLocation, useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { useAuth } from "../auth/AuthProvider";
import { PATHS } from "../router/paths";
import { Role, register } from "../api/auth";
import { GraduationCap } from "lucide-react";

type LocationState = {
  from?: string;
};

type AuthMode = "login" | "register";

const REGISTER_ROLES: Role[] = ["ETUDIANT", "PROFESSEUR", "SECRETARIAT"];

function getAuthErrorMessage(error: unknown, fallback: string) {
  if (axios.isAxiosError(error)) {
    if (!error.response) {
      return "Serveur indisponible. Vérifiez que l'API tourne et que l'URL est correcte.";
    }

    const status = error.response.status;
    const detail = (error.response.data as { detail?: string } | undefined)?.detail;

    if (status === 401) return "Identifiants invalides.";
    if (status === 403) return detail || "Compte non actif. Contactez l'administration.";
    if (status === 422) return "Requête invalide. Vérifiez les champs saisis.";
    if (status >= 500) return "Erreur serveur. Réessayez plus tard.";
  }

  return fallback;
}

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state || {}) as LocationState;

  const isRegisterPath = location.pathname === PATHS.public.register;
  const [mode, setMode] = useState<AuthMode>(isRegisterPath ? "register" : "login");

  useEffect(() => {
    setMode(isRegisterPath ? "register" : "login");
  }, [isRegisterPath]);

  const { signIn } = useAuth();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");

  const [nom, setNom] = useState("");
  const [prenom, setPrenom] = useState("");
  const [dateNaissance, setDateNaissance] = useState("");
  const [role, setRole] = useState<Role>("ETUDIANT");
  const [passwordConfirm, setPasswordConfirm] = useState("");

  const loginMutation = useMutation({
    mutationFn: async () => {
      console.assert(identifier.trim().length > 0, "[Login] identifiant requis");
      console.assert(password.length > 0, "[Login] mot de passe requis");

      // signIn appelle le backend + stocke le token + récupère /me.
      return await signIn(identifier.trim(), password);
    },
    onSuccess: ({ dashboard_path }) => {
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

  const registerMutation = useMutation({
    mutationFn: async () => {
      console.assert(nom.trim().length > 0, "[Register] nom requis");
      console.assert(prenom.trim().length > 0, "[Register] prenom requis");
      console.assert(dateNaissance.trim().length > 0, "[Register] date_naissance requise");
      console.assert(password.length >= 8, "[Register] mot de passe trop court");
      console.assert(password === passwordConfirm, "[Register] confirmation invalide");

      return await register({
        nom,
        prenom,
        date_naissance: dateNaissance,
        role,
        password,
      });
    },
  });

  const handleSwitch = (next: AuthMode) => {
    setMode(next);
    navigate(next === "login" ? PATHS.public.login : PATHS.public.register, { replace: true });
  };

  const loginErrorMessage = loginMutation.isError
    ? getAuthErrorMessage(loginMutation.error, "Identifiants invalides ou serveur indisponible.")
    : null;

  const registerErrorMessage = registerMutation.isError
    ? getAuthErrorMessage(registerMutation.error, "Erreur lors de l'inscription. Vérifiez vos informations.")
    : null;

  return (
    <div className="auth-shell">
      <div className="surface-card auth-card fade-up">
        <div className="auth-header mb-6">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary text-white">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[color:var(--primary)] text-white shadow-sm">
                <GraduationCap size={18} />
              </div>
          </div>
          <h1 className="text-3xl font-bold">CEPREA</h1>
          <p className="text-base text-slate-600">Certification de présence aux cours</p>
        </div>

        <div className="auth-tabs">
          <button
            type="button"
            className={`auth-tab ${mode === "login" ? "auth-tab-active" : ""}`}
            onClick={() => handleSwitch("login")}
          >
            Connexion
          </button>
          <button
            type="button"
            className={`auth-tab ${mode === "register" ? "auth-tab-active" : ""}`}
            onClick={() => handleSwitch("register")}
          >
            Inscription
          </button>
        </div>

        {mode === "login" ? (
          <form
            className="mt-6 form-stack space-y-8"
            onSubmit={(e) => {
              e.preventDefault();
              loginMutation.mutate();
            }}
          >
            <label className="form-field">
              <span className="form-label text-base font-semibold">Identifiant</span>
              <div className="mt-3">
                <input
                  className="form-input"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="matricule ou email"
                  autoComplete="username"
                />
              </div>
            </label>

            <label className="form-field">
              <span className="form-label mt-4 text-base font-semibold">Mot de passe</span>
              <div className="mt-3">
                <input
                  className="form-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  type="password"
                  autoComplete="current-password"
                />
              </div>
            </label>

            {loginErrorMessage ? (
              <div className="surface-soft border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {loginErrorMessage}
              </div>
            ) : null}

            <button type="submit" disabled={loginMutation.isPending} className="btn btn-primary w-full">
              {loginMutation.isPending ? "Connexion..." : "Se connecter"}
            </button>
          </form>
        ) : (
          <form
            className="mt-6 form-stack space-y-8"
            onSubmit={(e) => {
              e.preventDefault();
              registerMutation.mutate();
            }}
          >
            <div className="form-grid sm:grid-cols-2 gap-8">
              <label className="form-field">
                <span className="form-label text-base font-semibold">Prénom</span>
                <div className="mt-3">
                  <input className="form-input" value={prenom} onChange={(e) => setPrenom(e.target.value)} />
                </div>
              </label>
              <label className="form-field">
                <span className="form-label mt-4 text-base font-semibold">Nom</span>
                <div className="mt-3">
                  <input className="form-input" value={nom} onChange={(e) => setNom(e.target.value)} />
                </div>
              </label>
              <label className="form-field">
                <span className="form-label mt-4 text-base font-semibold">Date de naissance</span>
                <div className="mt-3">
                  <input
                    type="date"
                    className="form-input"
                    value={dateNaissance}
                    onChange={(e) => setDateNaissance(e.target.value)}
                  />
                </div>
              </label>
              <label className="form-field">
                <span className="form-label mt-4 text-base font-semibold">Rôle</span>
                <div className="mt-3">
                  <select className="form-input" value={role} onChange={(e) => setRole(e.target.value as Role)}>
                    {REGISTER_ROLES.map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </div>
              </label>
            </div>

            <label className="form-field">
              <span className="form-label mt-4 text-base font-semibold">Mot de passe</span>
              <div className="mt-3">
                <input
                  type="password"
                  className="form-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="8 caractères minimum"
                />
              </div>
            </label>
            <label className="form-field">
              <span className="form-label mt-4 text-base font-semibold">Confirmer le mot de passe</span>
              <div className="mt-3">
                <input
                  type="password"
                  className="form-input"
                  value={passwordConfirm}
                  onChange={(e) => setPasswordConfirm(e.target.value)}
                />
              </div>
            </label>

            <div className="form-hint">
              Votre email et matricule seront generes automatiquement et affiches apres inscription. Un administrateur devra activer votre compte.
            </div>

            {registerErrorMessage ? (
              <div className="surface-soft border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {registerErrorMessage}
              </div>
            ) : null}

            {registerMutation.isSuccess ? (
              <div className="surface-soft border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700 space-y-1">
                <p className="font-semibold">Inscription enregistree.</p>
                <p>Email genere : <span className="font-semibold">{registerMutation.data?.email ?? "N/A"}</span></p>
                <p>Matricule : <span className="font-semibold">{registerMutation.data?.matricule ?? "N/A"}</span></p>
                <p className="text-emerald-800">Un administrateur doit activer votre compte.</p>
              </div>
            ) : null}

            <button type="submit" disabled={registerMutation.isPending} className="btn btn-primary w-full">
              {registerMutation.isPending ? "Inscription..." : "S'inscrire"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
