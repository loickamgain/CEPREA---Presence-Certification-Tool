import { http } from "./http";

/**
 * Les rôles doivent matcher EXACTEMENT ceux du backend
 * (c'est le type que tu utilises dans AuthProvider + guards).
 */
export type Role = "ETUDIANT" | "PROFESSEUR" | "SECRETARIAT" | "ADMIN";

export type LoginResponse = {
  access_token: string;
  token_type: "bearer" | string;
  role: Role;
  dashboard_path: string;
  matricule: string;
  email: string;
};

export type MeResponse = {
  matricule: string;
  nom: string;
  prenom: string;
  email: string;
  role: Role;
  status: string;
  date_naissance: string;
  created_at: string;
  updated_at: string;
};

/**
 * POST /api/auth/login
 * Le backend renvoie access_token + role + dashboard_path.
 */
export async function login(identifier: string, password: string): Promise<LoginResponse> {
  console.assert(identifier.trim().length > 0, "[auth.login] identifier requis");
  console.assert(password.length > 0, "[auth.login] password requis");

  const body = new URLSearchParams();
  body.append("username", identifier);
  body.append("password", password);

  const { data } = await http.post<LoginResponse>("/auth/login", body, {
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
  });

  // Assertions de contrat
  console.assert(typeof data.access_token === "string" && data.access_token.length > 10, "[auth.login] access_token invalide");
  console.assert(typeof data.dashboard_path === "string" && data.dashboard_path.startsWith("/"), "[auth.login] dashboard_path invalide");
  console.assert(typeof data.role === "string", "[auth.login] role manquant");

  return data;
}

/**
 * GET /api/auth/me
 * Sert à hydrater l'utilisateur au refresh et au login.
 */
export async function me(): Promise<MeResponse> {
  const { data } = await http.get<MeResponse>("/auth/me");

  console.assert(data && typeof data === "object", "[auth.me] réponse invalide");
  console.assert(typeof data.role === "string", "[auth.me] role manquant");

  return data;
}
