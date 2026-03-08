export const TOKEN_KEY = "ceprea.token";
export const ROLE_KEY = "ceprea.role";

export type TokenStorage = {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  removeItem: (key: string) => Promise<void>;
};

export type TokenService = {
  getToken: () => Promise<string | null>;
  setToken: (token: string | null) => Promise<void>;
  clearToken: () => Promise<void>;
  getRole: () => Promise<string | null>;
  setRole: (role: string | null) => Promise<void>;
  clearRole: () => Promise<void>;
};

export function createWebStorage(): TokenStorage {
  return {
    async getItem(key: string) {
      return localStorage.getItem(key);
    },
    async setItem(key: string, value: string) {
      localStorage.setItem(key, value);
    },
    async removeItem(key: string) {
      localStorage.removeItem(key);
    },
  };
}

export type SecureStoreLike = {
  getItemAsync: (key: string) => Promise<string | null>;
  setItemAsync: (key: string, value: string) => Promise<void>;
  deleteItemAsync: (key: string) => Promise<void>;
};

export function createSecureStorage(secureStore: SecureStoreLike): TokenStorage {
  return {
    async getItem(key: string) {
      return secureStore.getItemAsync(key);
    },
    async setItem(key: string, value: string) {
      await secureStore.setItemAsync(key, value);
    },
    async removeItem(key: string) {
      await secureStore.deleteItemAsync(key);
    },
  };
}

export function createTokenService(storage: TokenStorage): TokenService {
  return {
    async getToken() {
      return storage.getItem(TOKEN_KEY);
    },
    async setToken(token) {
      if (!token) {
        await storage.removeItem(TOKEN_KEY);
        return;
      }
      await storage.setItem(TOKEN_KEY, token);
    },
    async clearToken() {
      await storage.removeItem(TOKEN_KEY);
    },
    async getRole() {
      return storage.getItem(ROLE_KEY);
    },
    async setRole(role) {
      if (!role) {
        await storage.removeItem(ROLE_KEY);
        return;
      }
      await storage.setItem(ROLE_KEY, role);
    },
    async clearRole() {
      await storage.removeItem(ROLE_KEY);
    },
  };
}
