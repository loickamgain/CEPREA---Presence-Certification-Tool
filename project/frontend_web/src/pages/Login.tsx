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

// --------- Fonctions utilitaires ---------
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

// --------- Composant principal ---------
export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state || {}) as LocationState;
  const { signIn } = useAuth();

  // Détermine le mode (login/register)
  const isRegisterPath = location.pathname === PATHS.public.register;
  const [mode, setMode] = useState<AuthMode>(isRegisterPath ? "register" : "login");

  useEffect(() => {
    setMode(isRegisterPath ? "register" : "login");
  }, [isRegisterPath]);

  // États du formulaire
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [nom, setNom] = useState("");
  const [prenom, setPrenom] = useState("");
  const [dateNaissance, setDateNaissance] = useState("");
  const [role, setRole] = useState<Role>("ETUDIANT");
  const [passwordConfirm, setPasswordConfirm] = useState("");

  // --- Mutations serveur ---
  const loginMutation = useMutation({
    mutationFn: async () => await signIn(identifier.trim(), password),
    onSuccess: ({ dashboard_path }) => {
      const target = state.from && state.from.startsWith("/") ? state.from : dashboard_path;
      navigate(target, { replace: true });
    },
  });

  const registerMutation = useMutation({
    mutationFn: async () => {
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

  // --------- Affichage du composant ---------
  return (
    <div className="auth-shell">
      <div className="surface-card auth-card fade-up">

        {/* --- En-tête CEPREA --- */}
        <div className="auth-header mb-6">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary text-white">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[color:var(--primary)] text-white shadow-sm">
              <GraduationCap size={18} />
            </div>
          </div>
          <h1 className="text-3xl font-bold">CEPREA</h1>
          <p className="text-base text-slate-600">Certification de présence aux cours</p>
        </div>

        {/* --- Onglets --- */}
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

        {/* =======================
            Formulaire CONNEXION
           ======================= */}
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
              <input
                className="form-input mt-1"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="matricule ou email"
                autoComplete="username"
              />
            </label>

            <label className="form-field">
              <span className="form-label text-base font-semibold">Mot de passe</span>
              <input
                className="form-input mt-1"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                type="password"
                autoComplete="current-password"
              />
            </label>

            {loginErrorMessage && (
              <div className="surface-soft border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {loginErrorMessage}
              </div>
            )}

            <button type="submit" disabled={loginMutation.isPending} className="btn btn-primary w-full">
              {loginMutation.isPending ? "Connexion..." : "Se connecter"}
            </button>
          </form>
        ) : (
          /* =======================
              Formulaire INSCRIPTION
             ======================= */
          <form
            className="mt-6 flex flex-col space-y-5"
            onSubmit={(e) => {
              e.preventDefault();
              registerMutation.mutate();
            }}
          >
            {/* Champs verticaux avec espace réduit entre label et input */}
            <label className="form-field">
              <span className="form-label text-base font-semibold">Prénom</span>
              <input
                className="form-input mt-1"
                value={prenom}
                onChange={(e) => setPrenom(e.target.value)}
              />
            </label>

            <label className="form-field">
              <span className="form-label text-base font-semibold">Nom</span>
              <input
                className="form-input mt-1"
                value={nom}
                onChange={(e) => setNom(e.target.value)}
              />
            </label>

            <label className="form-field">
              <span className="form-label text-base font-semibold">Date de naissance</span>
              <input
                type="date"
                className="form-input mt-1"
                value={dateNaissance}
                onChange={(e) => setDateNaissance(e.target.value)}
              />
            </label>

            <label className="form-field">
              <span className="form-label text-base font-semibold">Rôle</span>
              <select
                className="form-input mt-1"
                value={role}
                onChange={(e) => setRole(e.target.value as Role)}
              >
                {REGISTER_ROLES.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </label>

            <label className="form-field">
              <span className="form-label text-base font-semibold">Mot de passe</span>
              <input
                type="password"
                className="form-input mt-1"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="8 caractères minimum"
              />
            </label>

            <label className="form-field">
              <span className="form-label text-base font-semibold">Confirmer le mot de passe</span>
              <input
                type="password"
                className="form-input mt-1"
                value={passwordConfirm}
                onChange={(e) => setPasswordConfirm(e.target.value)}
              />
            </label>

            <div className="form-hint text-slate-600 text-sm">
              Votre matricule sera généré automatiquement après validation.
              Un administrateur devra activer votre compte.
            </div>

            {registerErrorMessage && (
              <div className="surface-soft border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {registerErrorMessage}
              </div>
            )}

            {/* ✅ Bloc succès modifié avec affichage complet : email, matricule, mot de passe */}
            {registerMutation.isSuccess && (
              <div className="surface-soft border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700 space-y-1">
                <p className="font-semibold">Inscription enregistrée.</p>
                <p>Email généré : <span className="font-semibold">{registerMutation.data?.email ?? "N/A"}</span></p>
                <p>Matricule : <span className="font-semibold">{registerMutation.data?.matricule ?? "N/A"}</span></p>
                <p>Mot de passe : <span className="font-semibold">{password}</span></p>
                <p className="text-emerald-800">Un administrateur doit activer votre compte.</p>
              </div>
            )}

            <button type="submit" disabled={registerMutation.isPending} className="btn btn-primary w-full">
              {registerMutation.isPending ? "Inscription..." : "S'inscrire"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
