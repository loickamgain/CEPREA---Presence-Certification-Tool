import { http } from "./http";

export async function checkin(session_code_id: string) {
  const res = await http.post("/student/presences/checkin", { session_code_id });
  return res.data;
}

export async function presences() {
  const res = await http.get("/student/sessions/presences");
  return res.data;
}
