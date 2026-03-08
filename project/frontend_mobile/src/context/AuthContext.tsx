import { createContext, useContext, useEffect, useMemo, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { MeResponse, Role } from "../types/auth";
import { login as apiLogin, me as apiMe } from "../services/authService";
import { setAuthToken } from "../services/apiClient";
import { assert } from "../utils/assert";

const TOKEN_KEY = "ceprea_token";
const ROLE_KEY = "ceprea_role";

type AuthState = {
  token: string | null;
  role: Role | null;
  user: MeResponse | null;
  loading: boolean;
  signIn: (identifier: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

function isRole(value: string | null): value is Role {
  return value === "ADMIN" || value === "PROFESSEUR" || value === "ETUDIANT" || value === "SECRETARIAT";
}

async function getStoredToken() {
  return AsyncStorage.getItem(TOKEN_KEY);
}

async function setStoredToken(token: string) {
  await AsyncStorage.setItem(TOKEN_KEY, token);
}

async function clearStoredToken() {
  await AsyncStorage.removeItem(TOKEN_KEY);
}

async function getStoredRole() {
  return AsyncStorage.getItem(ROLE_KEY);
}

async function setStoredRole(role: Role) {
  await AsyncStorage.setItem(ROLE_KEY, role);
}

async function clearStoredRole() {
  await AsyncStorage.removeItem(ROLE_KEY);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [role, setRole] = useState<Role | null>(null);
  const [user, setUser] = useState<MeResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const signOut = async () => {
    await clearStoredToken();
    await clearStoredRole();
    setAuthToken(null);
    setToken(null);
    setRole(null);
    setUser(null);
  };

  const refreshUser = async () => {
    if (!token) {
      setUser(null);
      return;
    }
    const me = await apiMe();
    setUser(me);
  };

  useEffect(() => {
    let alive = true;

    (async () => {
      const storedToken = await getStoredToken();
      const storedRole = await getStoredRole();
      if (!alive) return;
      setToken(storedToken);
      setRole(isRole(storedRole) ? storedRole : null);
    })();

    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    let alive = true;

    if (alive) setLoading(true);

    setAuthToken(token);

    (async () => {
      try {
        if (!token) {
          if (alive) setUser(null);
          return;
        }

        const me = await apiMe();
        assert(me && typeof me === "object", "Réponse /me invalide");

        if (alive) {
          setUser(me);
        }

        if (me.role && isRole(me.role)) {
          if (alive) setRole(me.role);
          await setStoredRole(me.role);
        }
      } catch (error) {
        console.warn("[AuthProvider] Échec /me, déconnexion.", error);
        if (alive) {
          await signOut();
        }
      } finally {
        if (alive) setLoading(false);
      }
    })();

    return () => {
      alive = false;
    };
  }, [token]);

  const signIn = async (identifier: string, password: string) => {
    assert(identifier.trim().length > 0, "Identifiant requis");
    assert(password.trim().length > 0, "Mot de passe requis");

    const data = await apiLogin(identifier, password);

    assert(typeof data.access_token === "string" && data.access_token.length > 0, "Token manquant");
    assert(isRole(data.role), `Rôle invalide: ${data.role}`);

    await setStoredToken(data.access_token);
    await setStoredRole(data.role);

    setToken(data.access_token);
    setRole(data.role);
    setAuthToken(data.access_token);

    const me = await apiMe();
    setUser(me);
  };

  const value = useMemo(
    () => ({
      token,
      role,
      user,
      loading,
      signIn,
      signOut,
      refreshUser
    }),
    [token, role, user, loading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth doit être utilisé dans AuthProvider");
  }
  return ctx;
}
