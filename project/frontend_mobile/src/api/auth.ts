import { http } from "./http";

export async function login(username: string, password: string) {
  const body = new URLSearchParams();
  body.append("username", username);
  body.append("password", password);

  const res = await http.post("/auth/login", body, {
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
  });
  return res.data; // access_token, role, dashboard_path...
}

export async function me() {
  const res = await http.get("/auth/me");
  return res.data;
}
