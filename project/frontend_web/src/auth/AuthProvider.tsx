import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { login as apiLogin, me as apiMe, Role, MeResponse } from "../api/auth";
import { setAuthToken } from "../api/http";

/**
 * Représente l'utilisateur retourné par /api/auth/me
 * → Typage volontairement minimal, extensible plus tard
 */
type UserMe = MeResponse;

/**
 * Interface exposée par le contexte d'authentification
 * → C'est le "contrat" utilisé par toute l'application
 */
type AuthState = {
  token: string | null;
  role: Role | null;
  user: UserMe | null;
  loading: boolean;

  signIn: (
    identifier: string,
    password: string
  ) => Promise<{ dashboard_path: string }>;

  signOut: () => void;
  refreshUser: () => Promise<void>;
};

/**
 * Contexte React (null par défaut pour forcer l'usage via le provider)
 */
const AuthCtx = createContext<AuthState | null>(null);

/**
 * Clés LocalStorage
 */
const LS_TOKEN = "ceprea.token";
const LS_ROLE = "ceprea.role";

/**
 * Vérifie qu'une string correspond bien à un Role valide
 * → Assertion runtime (important en cas de données corrompues)
 */
function isRole(value: string | null): value is Role {
  return (
    value === "ADMIN" ||
    value === "PROFESSEUR" ||
    value === "ETUDIANT" ||
    value === "SECRETARIAT"
  );
}

/**
 * Provider global d'authentification
 * → Doit entourer toute l'application (dans main.tsx)
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  /**
   * Token JWT (persisté)
   */
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem(LS_TOKEN)
  );

  /**
   * Rôle utilisateur (persisté mais validé)
   */
  const [role, setRole] = useState<Role | null>(() => {
    const raw = localStorage.getItem(LS_ROLE);
    return isRole(raw) ? raw : null;
  });

  /**
   * Données utilisateur complètes (source de vérité = /me)
   */
  const [user, setUser] = useState<UserMe | null>(null);

  /**
   * Indique si l'auth est en cours d'initialisation
   * → utilisé par ProtectedRoute
   */
  const [loading, setLoading] = useState(true);

  /**
   * Déconnexion centralisée
   * → purge totale de l'état + localStorage + axios
   */
  const signOut = () => {
    localStorage.removeItem(LS_TOKEN);
    localStorage.removeItem(LS_ROLE);

    setAuthToken(null);
    setToken(null);
    setRole(null);
    setUser(null);
  };

  /**
   * Rafraîchit explicitement /me pour mettre à jour l'état global.
   */
  const refreshUser = async () => {
    if (!token) {
      setUser(null);
      return;
    }
    const me = (await apiMe()) as UserMe;
    setUser(me);
  };

  /**
   * Effet déclenché à chaque changement de token
   * → initialise axios
   * → récupère l'utilisateur via /me
   */
  useEffect(() => {
    let alive = true; // évite les setState après un unmount

    // Injecte (ou retire) le token dans axios
    setAuthToken(token);

    (async () => {
      try {
        // Pas de token → utilisateur non connecté
        if (!token) {
          if (alive) setUser(null);
          return;
        }

        // Appel API /me (source de vérité)
        const me = (await apiMe()) as UserMe;

        // Assertion de cohérence
        console.assert(
          me && typeof me === "object",
          "[AuthProvider] /me doit retourner un objet utilisateur"
        );

        if (alive) setUser(me);

        // Synchronisation du rôle depuis /me si présent
        if (me.role) {
          console.assert(
            isRole(me.role),
            `[AuthProvider] Rôle invalide reçu depuis /me: ${me.role}`
          );

          if (isRole(me.role) && alive) {
            setRole(me.role);
            localStorage.setItem(LS_ROLE, me.role);
          }
        }
      } catch (error) {
        /**
         * Cas typique :
         * - token expiré
         * - token invalide
         * - backend indisponible
         *
         * → on force la déconnexion pour éviter un état incohérent
         */
        console.warn("[AuthProvider] Échec /me → déconnexion", error);
        if (alive) signOut();
      } finally {
        if (alive) setLoading(false);
      }
    })();

    return () => {
      alive = false;
    };
  }, [token]);

  /**
   * Connexion utilisateur
   */
  const signIn = async (identifier: string, password: string) => {
    console.assert(identifier.length > 0, "Identifier requis");
    console.assert(password.length > 0, "Mot de passe requis");

    const data = await apiLogin(identifier, password);

    // Assertions de contrat API
    console.assert(
    typeof data.access_token === "string" && data.access_token.length > 0,
    "Token manquant ou invalide dans la réponse login"
    );
    console.assert(
      isRole(data.role),
      `Rôle invalide dans la réponse login: ${data.role}`
    );
    console.assert(
      typeof data.dashboard_path === "string" && data.dashboard_path.startsWith("/"),
      "dashboard_path manquant ou invalide"
    );

    // Persistance
    localStorage.setItem(LS_TOKEN, data.access_token);
    localStorage.setItem(LS_ROLE, data.role);

    // Mise à jour état
    setToken(data.access_token);
    setRole(data.role);
    setAuthToken(data.access_token);

    // Récupération utilisateur complet
    const me = (await apiMe()) as UserMe;
    setUser(me);

    return { dashboard_path: data.dashboard_path };
  };

  /**
   * Valeur exposée au contexte
   * → mémorisée pour éviter des rerenders inutiles
   */
  const value = useMemo(
    () => ({
      token,
      role,
      user,
      loading,
      signIn,
      signOut,
      refreshUser,
    }),
    [token, role, user, loading, signOut, signIn, refreshUser]
  );

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

/**
 * Hook d'accès au contexte d'auth
 * → force l'utilisation correcte du provider
 */
export function useAuth() {
  const ctx = useContext(AuthCtx);

  if (!ctx) {
    throw new Error(
      "useAuth doit être utilisé à l'intérieur de <AuthProvider>"
    );
  }

  return ctx;
}
