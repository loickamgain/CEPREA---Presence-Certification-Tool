import { apiClient } from "./apiClient";
import type {
  UEOut,
  SessionOut,
  ReportOut,
  StudentUEOut,
  SecretariatAssignableUser,
  TeacherUEOut,
  PresenceOut,
  GlobalUeStats,
  GlobalBlocStats,
  GlobalProfessorStats,
  StudentUeStatsForSecretariat,
  StudentProfessorStatsForSecretariat,
  StudentBlocStatsForSecretariat
} from "../types/secretariat";
import { assert } from "../utils/assert";

function assertArray<T>(value: unknown, name: string): asserts value is T[] {
  assert(Array.isArray(value), `${name} doit être un tableau`);
}

export async function secretariatListUes(): Promise<UEOut[]> {
  const { data } = await apiClient.get<UEOut[]>("/secretariat/ues");
  assertArray<UEOut>(data, "secretariatListUes.data");
  return data;
}

export async function secretariatGetUe(code: string): Promise<UEOut> {
  assert(code.trim().length > 0, "code requis");
  const { data } = await apiClient.get<UEOut>(`/secretariat/ues/${encodeURIComponent(code)}`);
  assert(typeof data?.code === "string", "UE invalide");
  return data;
}

export async function secretariatSearchUes(search?: string, limit = 20): Promise<UEOut[]> {
  const { data } = await apiClient.get<UEOut[]>("/secretariat/ues/search", {
    params: {
      search: search?.trim() || undefined,
      limit
    }
  });
  assertArray<UEOut>(data, "secretariatSearchUes.data");
  return data;
}

export async function secretariatSearchAssignableUsers(
  role: "ETUDIANT" | "PROFESSEUR",
  search?: string,
  limit = 20
): Promise<SecretariatAssignableUser[]> {
  const { data } = await apiClient.get<SecretariatAssignableUser[]>("/secretariat/users/search", {
    params: {
      role,
      search: search?.trim() || undefined,
      limit
    }
  });
  assertArray<SecretariatAssignableUser>(data, "secretariatSearchAssignableUsers.data");
  return data;
}

export async function secretariatEnrollStudentUe(userMatricule: string, ueCode: string): Promise<StudentUEOut> {
  assert(userMatricule.trim().length > 0, "user_matricule requis");
  assert(ueCode.trim().length > 0, "ue_code requis");
  const { data } = await apiClient.post<StudentUEOut>("/secretariat/student-ues", {
    user_matricule: userMatricule,
    ue_code: ueCode
  });
  return data;
}

export async function secretariatAssignTeacherUe(userMatricule: string, ueCode: string): Promise<TeacherUEOut> {
  assert(userMatricule.trim().length > 0, "user_matricule requis");
  assert(ueCode.trim().length > 0, "ue_code requis");
  const { data } = await apiClient.post<TeacherUEOut>("/secretariat/teacher-ues", {
    user_matricule: userMatricule,
    ue_code: ueCode
  });
  return data;
}

export async function secretariatListSessions(): Promise<SessionOut[]> {
  const { data } = await apiClient.get<SessionOut[]>("/secretariat/sessions");
  assertArray<SessionOut>(data, "secretariatListSessions.data");
  return data;
}

export async function secretariatCountSessions(): Promise<number> {
  const { data } = await apiClient.get<{ count: number }>("/secretariat/sessions/count");
  assert(typeof data?.count === "number", "count manquant");
  return data.count;
}

export async function secretariatReportGlobal(start: string, end: string): Promise<ReportOut> {
  assert(start.trim().length > 0, "start requis");
  assert(end.trim().length > 0, "end requis");

  const { data } = await apiClient.post<ReportOut>("/secretariat/reports/global", null, {
    params: { start, end }
  });
  assert(typeof data?.id === "string", "Rapport global invalide");
  return data;
}

export async function secretariatReportStudent(studentMatricule: string, start: string, end: string): Promise<ReportOut> {
  assert(studentMatricule.trim().length > 0, "student_matricule requis");
  assert(start.trim().length > 0, "start requis");
  assert(end.trim().length > 0, "end requis");

  const { data } = await apiClient.post<ReportOut>(
    `/secretariat/reports/student/${encodeURIComponent(studentMatricule)}`,
    null,
    { params: { start, end } }
  );
  assert(typeof data?.id === "string", "Rapport étudiant invalide");
  return data;
}

export async function secretariatListReportsHistory(): Promise<ReportOut[]> {
  const { data } = await apiClient.get<ReportOut[]>("/secretariat/reports/history");
  assertArray<ReportOut>(data, "secretariatListReportsHistory.data");
  return data;
}

export async function secretariatListPresences(params?: {
  student_matricule?: string | null;
  ue_code?: string | null;
  start?: string | null;
  end?: string | null;
  heure_min?: string | null;
  heure_max?: string | null;
}): Promise<PresenceOut[]> {
  const { data } = await apiClient.get<PresenceOut[]>("/secretariat/presences", {
    params: {
      student_matricule: params?.student_matricule ?? undefined,
      ue_code: params?.ue_code ?? undefined,
      start: params?.start ?? undefined,
      end: params?.end ?? undefined,
      heure_min: params?.heure_min ?? undefined,
      heure_max: params?.heure_max ?? undefined
    }
  });
  assertArray<PresenceOut>(data, "secretariatListPresences.data");
  return data;
}

export async function secretariatReportGlobalByUe(start: string, end: string): Promise<GlobalUeStats[]> {
  assert(start.trim().length > 0, "start requis");
  assert(end.trim().length > 0, "end requis");
  const { data } = await apiClient.post<GlobalUeStats[]>("/secretariat/reports/global/by-ue", null, {
    params: { start, end }
  });
  assertArray<GlobalUeStats>(data, "secretariatReportGlobalByUe.data");
  return data;
}

export async function secretariatReportGlobalByBloc(start: string, end: string): Promise<GlobalBlocStats[]> {
  assert(start.trim().length > 0, "start requis");
  assert(end.trim().length > 0, "end requis");
  const { data } = await apiClient.post<GlobalBlocStats[]>("/secretariat/reports/global/by-bloc", null, {
    params: { start, end }
  });
  assertArray<GlobalBlocStats>(data, "secretariatReportGlobalByBloc.data");
  return data;
}

export async function secretariatReportGlobalByProfessor(start: string, end: string): Promise<GlobalProfessorStats[]> {
  assert(start.trim().length > 0, "start requis");
  assert(end.trim().length > 0, "end requis");
  const { data } = await apiClient.post<GlobalProfessorStats[]>("/secretariat/reports/global/by-professor", null, {
    params: { start, end }
  });
  assertArray<GlobalProfessorStats>(data, "secretariatReportGlobalByProfessor.data");
  return data;
}

export async function secretariatReportStudentByUe(studentMatricule: string, start: string, end: string): Promise<StudentUeStatsForSecretariat[]> {
  assert(studentMatricule.trim().length > 0, "student_matricule requis");
  assert(start.trim().length > 0, "start requis");
  assert(end.trim().length > 0, "end requis");
  const { data } = await apiClient.post<StudentUeStatsForSecretariat[]>(
    `/secretariat/reports/student/${encodeURIComponent(studentMatricule)}/by-ue`,
    null,
    { params: { start, end } }
  );
  assertArray<StudentUeStatsForSecretariat>(data, "secretariatReportStudentByUe.data");
  return data;
}

export async function secretariatReportStudentByProfessor(studentMatricule: string, start: string, end: string): Promise<StudentProfessorStatsForSecretariat[]> {
  assert(studentMatricule.trim().length > 0, "student_matricule requis");
  assert(start.trim().length > 0, "start requis");
  assert(end.trim().length > 0, "end requis");
  const { data } = await apiClient.post<StudentProfessorStatsForSecretariat[]>(
    `/secretariat/reports/student/${encodeURIComponent(studentMatricule)}/by-professor`,
    null,
    { params: { start, end } }
  );
  assertArray<StudentProfessorStatsForSecretariat>(data, "secretariatReportStudentByProfessor.data");
  return data;
}

export async function secretariatReportStudentByBloc(studentMatricule: string, start: string, end: string): Promise<StudentBlocStatsForSecretariat[]> {
  assert(studentMatricule.trim().length > 0, "student_matricule requis");
  assert(start.trim().length > 0, "start requis");
  assert(end.trim().length > 0, "end requis");
  const { data } = await apiClient.post<StudentBlocStatsForSecretariat[]>(
    `/secretariat/reports/student/${encodeURIComponent(studentMatricule)}/by-bloc`,
    null,
    { params: { start, end } }
  );
  assertArray<StudentBlocStatsForSecretariat>(data, "secretariatReportStudentByBloc.data");
  return data;
}

export async function secretariatExportGlobalCsv(start: string, end: string): Promise<string> {
  assert(start.trim().length > 0, "start requis");
  assert(end.trim().length > 0, "end requis");
  const res = await apiClient.post("/secretariat/reports/global/export/csv", null, {
    params: { start, end },
    responseType: "text"
  });
  return String(res.data ?? "");
}

export async function secretariatExportStudentCsv(studentMatricule: string, start: string, end: string): Promise<string> {
  assert(studentMatricule.trim().length > 0, "student_matricule requis");
  assert(start.trim().length > 0, "start requis");
  assert(end.trim().length > 0, "end requis");
  const res = await apiClient.post(`/secretariat/reports/student/${encodeURIComponent(studentMatricule)}/export/csv`, null, {
    params: { start, end },
    responseType: "text"
  });
  return String(res.data ?? "");
}

function toPdfBytes(data: unknown): Uint8Array {
  if (data instanceof ArrayBuffer) {
    return new Uint8Array(data);
  }
  if (ArrayBuffer.isView(data)) {
    return new Uint8Array(data.buffer);
  }
  if (typeof data === "string") {
    const bytes = new Uint8Array(data.length);
    for (let i = 0; i < data.length; i += 1) {
      bytes[i] = data.charCodeAt(i) & 0xff;
    }
    return bytes;
  }
  throw new Error("Format PDF inattendu reçu depuis le backend.");
}

export async function secretariatExportGlobalPdf(start: string, end: string): Promise<Uint8Array> {
  assert(start.trim().length > 0, "start requis");
  assert(end.trim().length > 0, "end requis");
  const res = await apiClient.post("/secretariat/reports/global/export/pdf", null, {
    params: { start, end },
    responseType: "arraybuffer"
  });
  return toPdfBytes(res.data);
}

export async function secretariatExportStudentPdf(studentMatricule: string, start: string, end: string): Promise<Uint8Array> {
  assert(studentMatricule.trim().length > 0, "student_matricule requis");
  assert(start.trim().length > 0, "start requis");
  assert(end.trim().length > 0, "end requis");
  const res = await apiClient.post(
    `/secretariat/reports/student/${encodeURIComponent(studentMatricule)}/export/pdf`,
    null,
    {
      params: { start, end },
      responseType: "arraybuffer"
    }
  );
  return toPdfBytes(res.data);
}
