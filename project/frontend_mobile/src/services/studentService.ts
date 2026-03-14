import { apiClient } from "./apiClient";
import type {
  UEOut,
  SessionOut,
  PresenceOut,
  PresenceWithSessionOut,
  StudentUEOut,
  JustificationDocumentOut,
  JustificationDocumentCreate,
  ReportOut,
  StudentUeStats,
  StudentUePresenceSeries
} from "../types/student";
import { assert } from "../utils/assert";

function assertArray<T>(value: unknown, name: string): asserts value is T[] {
  assert(Array.isArray(value), `${name} doit être un tableau`);
}

export async function studentGetAvailableUes(): Promise<UEOut[]> {
  const { data } = await apiClient.get<UEOut[]>("/student/ues/available");
  assertArray<UEOut>(data, "studentGetAvailableUes.data");
  return data;
}

export async function studentGetMyUes(): Promise<UEOut[]> {
  const { data } = await apiClient.get<UEOut[]>("/student/ues/my");
  assertArray<UEOut>(data, "studentGetMyUes.data");
  return data;
}

export async function studentEnrollUe(ueCode: string): Promise<StudentUEOut> {
  assert(ueCode.trim().length > 0, "ueCode requis");
  const { data } = await apiClient.post<StudentUEOut>("/student/ues/enroll", { ue_code: ueCode });
  assert(typeof data?.ue_code === "string", "ue_code manquant");
  return data;
}

export async function studentUnenrollUe(ueCode: string): Promise<void> {
  assert(ueCode.trim().length > 0, "ueCode requis");
  await apiClient.delete(`/student/ues/${encodeURIComponent(ueCode)}`);
}

export async function studentGetSessions(): Promise<SessionOut[]> {
  const { data } = await apiClient.get<SessionOut[]>("/student/sessions");
  assertArray<SessionOut>(data, "studentGetSessions.data");
  return data;
}

export async function studentGetPresences(): Promise<PresenceOut[]> {
  const { data } = await apiClient.get<PresenceOut[]>("/student/sessions/presences");
  assertArray<PresenceOut>(data, "studentGetPresences.data");
  return data;
}

export async function studentGetAbsences(): Promise<PresenceWithSessionOut[]> {
  const { data } = await apiClient.get<PresenceWithSessionOut[]>("/student/absences");
  assertArray<PresenceWithSessionOut>(data, "studentGetAbsences.data");
  return data;
}

export async function studentCheckin(sessionCodeId: string): Promise<PresenceOut> {
  assert(sessionCodeId.trim().length > 0, "session_code_id requis");
  const { data } = await apiClient.post<PresenceOut>("/student/presences/checkin", {
    session_code_id: sessionCodeId
  });
  assert(typeof data?.id === "string", "Présence invalide");
  return data;
}

export async function studentGetJustifications(): Promise<JustificationDocumentOut[]> {
  const { data } = await apiClient.get<JustificationDocumentOut[]>("/student/justifications");
  assertArray<JustificationDocumentOut>(data, "studentGetJustifications.data");
  return data;
}

export async function studentCreateJustification(payload: JustificationDocumentCreate): Promise<JustificationDocumentOut> {
  assert(payload && typeof payload === "object", "Payload requis");
  assert(payload.presence_id.trim().length > 0, "presence_id requis");
  assert(payload.justif_type.trim().length > 0, "justif_type requis");
  assert(payload.fichier_ref.trim().length > 0, "fichier_ref requis");
  assert(payload.intitule.trim().length > 0, "intitule requis");

  const { data } = await apiClient.post<JustificationDocumentOut>("/student/justifications", payload);
  assert(typeof data?.id === "string", "Justificatif invalide");
  return data;
}

export async function studentGetStats(): Promise<ReportOut> {
  const { data } = await apiClient.get<ReportOut>("/student/stats");
  assert(typeof data?.id === "string", "Rapport invalide");
  return data;
}

export async function studentGetStatsByUE(params?: {
  start?: string | null;
  end?: string | null;
}): Promise<StudentUeStats[]> {
  const { data } = await apiClient.get<StudentUeStats[]>("/student/stats/by-ue", {
    params: {
      start: params?.start ?? undefined,
      end: params?.end ?? undefined
    }
  });
  assertArray<StudentUeStats>(data, "studentGetStatsByUE.data");
  return data;
}

export async function studentGetStatsByUEPresenceSeries(params?: {
  start?: string | null;
  end?: string | null;
  granularity?: "day" | "week" | "month" | "academic_year" | null;
}): Promise<StudentUePresenceSeries[]> {
  const { data } = await apiClient.get<StudentUePresenceSeries[]>("/student/stats/by-ue/series", {
    params: {
      start: params?.start ?? undefined,
      end: params?.end ?? undefined,
      granularity: params?.granularity ?? undefined
    }
  });
  assertArray<StudentUePresenceSeries>(data, "studentGetStatsByUEPresenceSeries.data");
  return data;
}
