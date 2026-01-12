import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { login as apiLogin, me as apiMe, Role } from "../api/auth";
import { setAuthToken } from "../api/http";

type AuthState = {
  token: string | null;
  role: Role | null;
  user: any | null;
  loading: boolean;
  signIn: (identifier: string, password: string) => Promise<{ dashboard_path: string }>;
  signOut: () => void;
};

const AuthCtx = createContext<AuthState | null>(null);

const LS_TOKEN = "ceprea.token";
const LS_ROLE = "ceprea.role";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(localStorage.getItem(LS_TOKEN));
  const [role, setRole] = useState<Role | null>((localStorage.getItem(LS_ROLE) as Role) || null);
  const [user, setUser] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setAuthToken(token);
    (async () => {
      try {
        if (token) setUser(await apiMe());
      } finally {
        setLoading(false);
      }
    })();
  }, [token]);

  const signIn = async (identifier: string, password: string) => {
    const data = await apiLogin(identifier, password);

    localStorage.setItem(LS_TOKEN, data.access_token);
    localStorage.setItem(LS_ROLE, data.role);

    setToken(data.access_token);
    setRole(data.role);
    setAuthToken(data.access_token);

    setUser(await apiMe());
    return { dashboard_path: data.dashboard_path };
  };

  const signOut = () => {
    localStorage.removeItem(LS_TOKEN);
    localStorage.removeItem(LS_ROLE);
    setAuthToken(null);
    setToken(null);
    setRole(null);
    setUser(null);
  };

  const value = useMemo(() => ({ token, role, user, loading, signIn, signOut }), [token, role, user, loading]);
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthCtx);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
