import Constants from "expo-constants";
import { assert } from "../utils/assert";

const extra = (Constants.expoConfig?.extra ?? {}) as {
  apiBaseUrl?: string;
  env?: string;
};

function extractHost(value?: string): string | null {
  if (!value) return null;

  const trimmed = value.trim();
  if (!trimmed) return null;

  if (trimmed.includes("://")) {
    try {
      return new URL(trimmed).hostname;
    } catch {
      return null;
    }
  }

  const host = trimmed.split("/")[0]?.split(":")[0];
  return host && host.length > 0 ? host : null;
}

function inferExpoLanApiBaseUrl(): string {
  const constants = Constants as unknown as {
    expoConfig?: { hostUri?: string };
    expoGoConfig?: { debuggerHost?: string };
    manifest2?: { extra?: { expoGo?: { debuggerHost?: string } } };
    manifest?: { debuggerHost?: string };
  };

  const hostCandidates = [
    constants.expoConfig?.hostUri,
    constants.expoGoConfig?.debuggerHost,
    constants.manifest2?.extra?.expoGo?.debuggerHost,
    constants.manifest?.debuggerHost
  ];

  for (const candidate of hostCandidates) {
    const host = extractHost(candidate);
    if (host) {
      return `http://${host}:8000/api`;
    }
  }

  return "";
}

const apiBaseUrl =
  process.env.EXPO_PUBLIC_API_BASE_URL?.trim() ||
  extra.apiBaseUrl?.trim() ||
  inferExpoLanApiBaseUrl() ||
  "http://localhost:8000/api";

assert(
  typeof apiBaseUrl === "string" && apiBaseUrl.length > 0,
  "URL API manquante. Définissez EXPO_PUBLIC_API_BASE_URL."
);

export const ENV = {
  apiBaseUrl,
  env: extra.env ?? "dev"
};
