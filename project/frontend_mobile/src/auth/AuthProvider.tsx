import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { login as apiLogin, me as apiMe } from "../api/auth";
import { setAuthToken } from "../api/http";

type AuthState = {
  token: string | null;
  role: string | null;
  user: any | null;
  loading: boolean;
  signIn: (identifier: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const Ctx = createContext<AuthState | null>(null);

const K_TOKEN = "ceprea.token";
const K_ROLE = "ceprea.role";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [user, setUser] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const t = await AsyncStorage.getItem(K_TOKEN);
      const r = await AsyncStorage.getItem(K_ROLE);
      setAuthToken(t);
      setToken(t);
      setRole(r);
      if (t) {
        try { setUser(await apiMe()); } catch {}
      }
      setLoading(false);
    })();
  }, []);

  const signIn = async (identifier: string, password: string) => {
    const data = await apiLogin(identifier, password);
    await AsyncStorage.setItem(K_TOKEN, data.access_token);
    await AsyncStorage.setItem(K_ROLE, data.role);
    setAuthToken(data.access_token);
    setToken(data.access_token);
    setRole(data.role);
    setUser(await apiMe());
  };

  const signOut = async () => {
    await AsyncStorage.multiRemove([K_TOKEN, K_ROLE]);
    setAuthToken(null);
    setToken(null);
    setRole(null);
    setUser(null);
  };

  const value = useMemo(() => ({ token, role, user, loading, signIn, signOut }), [token, role, user, loading]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
