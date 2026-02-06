import axios from "axios";

/**
 * Base URL API.
 * - DEV (browser) : souvent "http://localhost:8000/api"
 * - PROD (nginx proxy) : "/api"
 */
export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "/api";

// Assert de cohérence (évite des appels vers "undefined")
console.assert(
  typeof API_BASE_URL === "string" && API_BASE_URL.length > 0,
  `[http] VITE_API_BASE_URL invalide: ${String(API_BASE_URL)}`
);

export const http = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
});

/**
 * Injecte le token dans l'en-tête Authorization.
 * Appelé par AuthProvider à chaque changement de token.
 */
export function setAuthToken(token?: string | null) {
  if (token) {
    http.defaults.headers.common.Authorization = `Bearer ${token}`;
  } else {
    delete http.defaults.headers.common.Authorization;
  }
}
