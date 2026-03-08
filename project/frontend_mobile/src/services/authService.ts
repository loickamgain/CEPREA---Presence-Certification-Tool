import { apiClient } from "./apiClient";
import type {
  LoginResponse,
  MeResponse,
  RegisterRequest,
  RegisterResponse,
  UserPhotoUpdateRequest
} from "../types/auth";
import { assert } from "../utils/assert";

export async function login(identifier: string, password: string): Promise<LoginResponse> {
  assert(identifier.trim().length > 0, "Identifiant requis");
  assert(password.length > 0, "Mot de passe requis");

  const body = `username=${encodeURIComponent(identifier)}&password=${encodeURIComponent(password)}`;

  const { data } = await apiClient.post<LoginResponse>("/auth/login", body, {
    headers: { "Content-Type": "application/x-www-form-urlencoded" }
  });

  assert(typeof data.access_token === "string" && data.access_token.length > 10, "Token invalide");
  assert(typeof data.dashboard_path === "string" && data.dashboard_path.startsWith("/"), "dashboard_path invalide");
  assert(typeof data.role === "string", "Rôle manquant");

  return data;
}

export async function me(): Promise<MeResponse> {
  const { data } = await apiClient.get<MeResponse>("/auth/me");
  assert(typeof data?.matricule === "string", "Matricule manquant dans /me");
  return data;
}

export async function register(payload: RegisterRequest): Promise<RegisterResponse> {
  assert(payload && typeof payload === "object", "Payload requis");
  assert(payload.nom.trim().length > 0, "Nom requis");
  assert(payload.prenom.trim().length > 0, "Prénom requis");
  assert(payload.date_naissance.trim().length > 0, "Date de naissance requise");
  assert(payload.password.length >= 8, "Mot de passe trop court");

  const { data } = await apiClient.post<RegisterResponse>("/auth/register", payload);
  assert(typeof data?.matricule === "string", "Matricule manquant dans la réponse");
  return data;
}

export async function logout(): Promise<void> {
  await apiClient.post("/auth/logout");
}

export async function updateMyPhoto(payload: UserPhotoUpdateRequest): Promise<MeResponse> {
  const { data } = await apiClient.patch<MeResponse>("/auth/me/photo", payload);
  assert(typeof data?.matricule === "string", "Réponse update photo invalide");
  return data;
}
