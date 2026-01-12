import { http } from "./http";

export type Role = "ETUDIANT" | "PROFESSEUR" | "SECRETARIAT" | "ADMIN";

export type LoginResponse = {
  access_token: string;
  token_type: "bearer";
  role: Role;
  dashboard_path: string;
  matricule: string;
  email: string;
};

export async function login(username: string, password: string) {
  const body = new URLSearchParams();
  body.append("username", username);
  body.append("password", password);

  const res = await http.post<LoginResponse>("/auth/login", body, {
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
  });
  return res.data;
}

export async function me() {
  const res = await http.get("/auth/me");
  return res.data;
}
