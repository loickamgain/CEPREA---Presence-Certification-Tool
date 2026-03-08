import type { AxiosInstance } from "axios";
import type { Role } from "./auth";

type ISODate = string;
type ISODateTime = string;

function assertNonEmptyString(v: unknown, name: string): asserts v is string {
  console.assert(typeof v === "string" && v.trim().length > 0, `[admin] ${name} doit être une string non vide`);
}
function assertArray<T>(v: unknown, name: string): asserts v is T[] {
  console.assert(Array.isArray(v), `[admin] ${name} doit être un tableau`);
}

export type UserOut = {
  matricule: string;
  nom: string;
  prenom: string;
  email: string;
  role: Role;
  status: string;
  date_naissance: ISODate;
  photo_url?: string | null;
  created_at: ISODateTime;
  updated_at: ISODateTime;
};

export type AdminOverviewStats = {
  total_users: number;
  users_by_role: Record<string, number>;
  users_by_status: Record<string, number>;
  total_ues: number;
  total_sessions: number;
  total_presences: number;
  total_reports: number;
};

export type AdminCreateUserRequest = {
  nom: string;
  prenom: string;
  date_naissance: ISODate;
  role: Role;
  password: string;
  email?: string | null;
  matricule?: string | null;
  status?: string | null;
};

export type AdminUpdateUserRequest = {
  nom?: string | null;
  prenom?: string | null;
  date_naissance?: ISODate | null;
  role?: Role | null;
  status?: string | null;
  email?: string | null;
  password?: string | null;
};

export function createAdminApi(http: AxiosInstance) {
  async function adminGetOverview(): Promise<AdminOverviewStats> {
    const { data } = await http.get<AdminOverviewStats>("/admin/overview");
    console.assert(typeof data?.total_users === "number", "[adminGetOverview] total_users manquant");
    return data;
  }

  async function adminListUsers(params?: {
    role?: Role | null;
    status_filter?: string | null;
    search?: string | null;
    limit?: number | null;
    offset?: number | null;
  }): Promise<UserOut[]> {
    const { data } = await http.get<UserOut[]>("/admin/users", { params: params ?? {} });
    assertArray<UserOut>(data, "adminListUsers.data");
    return data;
  }

  async function adminGetUser(matricule: string): Promise<UserOut> {
    assertNonEmptyString(matricule, "matricule");
    const { data } = await http.get<UserOut>(`/admin/users/${encodeURIComponent(matricule)}`);
    console.assert(typeof data?.matricule === "string", "[adminGetUser] matricule manquant");
    return data;
  }

  async function adminCreateUser(payload: AdminCreateUserRequest): Promise<UserOut> {
    console.assert(payload && typeof payload === "object", "[adminCreateUser] payload requis");
    assertNonEmptyString(payload.nom, "payload.nom");
    assertNonEmptyString(payload.prenom, "payload.prenom");
    assertNonEmptyString(payload.date_naissance, "payload.date_naissance");
    assertNonEmptyString(payload.password, "payload.password");
    const { data } = await http.post<UserOut>("/admin/users", payload);
    console.assert(typeof data?.matricule === "string", "[adminCreateUser] matricule manquant");
    return data;
  }

  async function adminUpdateUser(matricule: string, payload: AdminUpdateUserRequest): Promise<UserOut> {
    assertNonEmptyString(matricule, "matricule");
    console.assert(payload && typeof payload === "object", "[adminUpdateUser] payload requis");
    const { data } = await http.patch<UserOut>(`/admin/users/${encodeURIComponent(matricule)}`, payload);
    console.assert(typeof data?.matricule === "string", "[adminUpdateUser] matricule manquant");
    return data;
  }

  async function adminActivateUser(matricule: string): Promise<UserOut> {
    assertNonEmptyString(matricule, "matricule");
    const { data } = await http.post<UserOut>(`/admin/users/${encodeURIComponent(matricule)}/activate`);
    return data;
  }

  async function adminSuspendUser(matricule: string): Promise<UserOut> {
    assertNonEmptyString(matricule, "matricule");
    const { data } = await http.post<UserOut>(`/admin/users/${encodeURIComponent(matricule)}/suspend`);
    return data;
  }

  async function adminRefuseUser(matricule: string): Promise<UserOut> {
    assertNonEmptyString(matricule, "matricule");
    const { data } = await http.post<UserOut>(`/admin/users/${encodeURIComponent(matricule)}/refuse`);
    return data;
  }

  async function adminDeleteUser(matricule: string): Promise<void> {
    assertNonEmptyString(matricule, "matricule");
    await http.delete(`/admin/users/${encodeURIComponent(matricule)}`);
  }

  return {
    adminGetOverview,
    adminListUsers,
    adminGetUser,
    adminCreateUser,
    adminUpdateUser,
    adminActivateUser,
    adminSuspendUser,
    adminRefuseUser,
    adminDeleteUser,
  };
}
