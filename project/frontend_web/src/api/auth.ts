import { http } from "./http";

/**
 * Les rôles doivent matcher EXACTEMENT ceux du backend
 * (c'est le type que tu utilises dans AuthProvider + guards).
 */
export type Role = "ETUDIANT" | "PROFESSEUR" | "SECRETARIAT" | "ADMIN";
export type UserStatus = "PENDING" | "ACTIVE" | "REFUSED" | "SUSPENDED";

export type LoginResponse = {
  access_token: string;
  token_type: "bearer" | string;
  role: Role;
  dashboard_path: string;
  matricule: string;
  email: string;
  status: UserStatus;
};

export type MeResponse = {
  matricule: string;
  nom: string;
  prenom: string;
  email: string;
  role: Role;
  status: UserStatus;
  date_naissance: string;
  photo_url?: string | null;
  created_at: string;
  updated_at: string;
};

export type RegisterRequest = {
  nom: string;
  prenom: string;
  date_naissance: string;
  role: Role;
  password: string;
};

export type RegisterResponse = MeResponse;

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
  console.assert(typeof data.status === "string", "[auth.login] status manquant");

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

/**
 * POST /api/auth/register
 * Inscription (hors ADMIN).
 */
export async function register(payload: RegisterRequest): Promise<RegisterResponse> {
  console.assert(payload && typeof payload === "object", "[auth.register] payload requis");
  console.assert(payload.nom.trim().length > 0, "[auth.register] nom requis");
  console.assert(payload.prenom.trim().length > 0, "[auth.register] prenom requis");
  console.assert(!!payload.date_naissance, "[auth.register] date_naissance requise");
  console.assert(payload.password.length >= 8, "[auth.register] mot de passe trop court");

  const { data } = await http.post<RegisterResponse>("/auth/register", payload);
  console.assert(typeof data.matricule === "string", "[auth.register] matricule manquant");
  return data;
}

/**
 * PATCH /api/auth/me/photo
 * Mise à jour de la photo de profil.
 */
export async function updateMyPhoto(payload: { photo_url?: string | null }): Promise<MeResponse> {
  console.assert(payload && typeof payload === "object", "[auth.updateMyPhoto] payload requis");
  const { data } = await http.patch<MeResponse>("/auth/me/photo", payload);
  return data;
}

/**
 * POST /api/auth/logout
 * Le backend valide le token, puis le front supprime la session locale.
 */
export async function logout(): Promise<void> {
  await http.post("/auth/logout");
}
