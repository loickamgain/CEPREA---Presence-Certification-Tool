import { apiClient } from "./apiClient";
import type { AdminCreateUserRequest, AdminOverviewStats, UserOut, AdminUpdateUserRequest } from "../types/admin";
import { assert } from "../utils/assert";
import type { Role } from "../types/auth";

function assertArray<T>(value: unknown, name: string): asserts value is T[] {
  assert(Array.isArray(value), `${name} doit être un tableau`);
}

export async function adminGetOverview(): Promise<AdminOverviewStats> {
  const { data } = await apiClient.get<AdminOverviewStats>("/admin/overview");
  assert(typeof data?.total_users === "number", "Statistiques invalides");
  return data;
}

export async function adminListUsers(params?: {
  role?: Role | null;
  status_filter?: string | null;
  search?: string | null;
}): Promise<UserOut[]> {
  const { data } = await apiClient.get<UserOut[]>("/admin/users", { params: params ?? {} });
  assertArray<UserOut>(data, "adminListUsers.data");
  return data;
}

export async function adminGetUser(matricule: string): Promise<UserOut> {
  assert(matricule.trim().length > 0, "Matricule requis");
  const { data } = await apiClient.get<UserOut>(`/admin/users/${encodeURIComponent(matricule)}`);
  assert(typeof data?.matricule === "string", "Utilisateur invalide");
  return data;
}

export async function adminCreateUser(payload: AdminCreateUserRequest): Promise<UserOut> {
  assert(payload && typeof payload === "object", "Payload requis");
  assert(payload.nom.trim().length > 0, "Nom requis");
  assert(payload.prenom.trim().length > 0, "Prénom requis");
  assert(payload.date_naissance.trim().length > 0, "Date de naissance requise");
  assert(payload.password.length >= 8, "Mot de passe trop court");

  const { data } = await apiClient.post<UserOut>("/admin/users", payload);
  assert(typeof data?.matricule === "string", "Réponse création utilisateur invalide");
  return data;
}

export async function adminActivateUser(matricule: string): Promise<UserOut> {
  assert(matricule.trim().length > 0, "Matricule requis");
  const { data } = await apiClient.post<UserOut>(`/admin/users/${encodeURIComponent(matricule)}/activate`);
  return data;
}

export async function adminSuspendUser(matricule: string): Promise<UserOut> {
  assert(matricule.trim().length > 0, "Matricule requis");
  const { data } = await apiClient.post<UserOut>(`/admin/users/${encodeURIComponent(matricule)}/suspend`);
  return data;
}

export async function adminRefuseUser(matricule: string): Promise<UserOut> {
  assert(matricule.trim().length > 0, "Matricule requis");
  const { data } = await apiClient.post<UserOut>(`/admin/users/${encodeURIComponent(matricule)}/refuse`);
  return data;
}

export async function adminUpdateUser(matricule: string, payload: AdminUpdateUserRequest): Promise<UserOut> {
  assert(matricule.trim().length > 0, "Matricule requis");
  assert(payload && typeof payload === "object", "Payload requis");
  const { data } = await apiClient.patch<UserOut>(`/admin/users/${encodeURIComponent(matricule)}`, payload);
  return data;
}
