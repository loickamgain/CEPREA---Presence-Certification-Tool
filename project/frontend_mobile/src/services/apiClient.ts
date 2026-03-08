import axios from "axios";
import { ENV } from "../config/env";
import { assert } from "../utils/assert";

assert(
  typeof ENV.apiBaseUrl === "string" && ENV.apiBaseUrl.length > 0,
  "ENV.apiBaseUrl invalide"
);

const apiClient = axios.create({
  baseURL: ENV.apiBaseUrl,
  timeout: 15000
});

let authToken: string | null = null;

export function setAuthToken(token?: string | null) {
  authToken = token ?? null;
}

apiClient.interceptors.request.use((config) => {
  if (authToken) {
    config.headers = config.headers ?? {};
    config.headers.Authorization = `Bearer ${authToken}`;
  }
  return config;
});

export { apiClient };
