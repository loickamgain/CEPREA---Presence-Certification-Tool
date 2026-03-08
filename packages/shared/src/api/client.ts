import axios, { AxiosError, AxiosInstance } from "axios";

export type ApiError = {
  status?: number;
  message: string;
  detail?: string;
  raw?: unknown;
};

export type ApiClientOptions = {
  baseURL: string;
  timeoutMs?: number;
};

let http: AxiosInstance | null = null;
let apiBaseUrl = "";

export function initApiClient(options: ApiClientOptions): AxiosInstance {
  apiBaseUrl = options.baseURL;
  http = axios.create({
    baseURL: options.baseURL,
    timeout: options.timeoutMs ?? 15000,
  });
  return http;
}

export function getApiBaseUrl(): string {
  return apiBaseUrl;
}

export function getHttp(): AxiosInstance {
  if (!http) {
    throw new Error("[shared/api] HTTP client not initialized. Call initApiClient() first.");
  }
  return http;
}

export function setAuthToken(token?: string | null) {
  const client = getHttp();
  if (token) {
    client.defaults.headers.common.Authorization = `Bearer ${token}`;
  } else {
    delete client.defaults.headers.common.Authorization;
  }
}

export function normalizeApiError(error: unknown, fallback = "Une erreur est survenue."): ApiError {
  if (axios.isAxiosError(error)) {
    const axiosError = error as AxiosError<{ detail?: string }>;
    return {
      status: axiosError.response?.status,
      message: axiosError.message || fallback,
      detail: axiosError.response?.data?.detail,
      raw: error,
    };
  }
  return { message: fallback, raw: error };
}
