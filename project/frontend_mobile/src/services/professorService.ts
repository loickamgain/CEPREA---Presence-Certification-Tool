import { apiClient } from "./apiClient";
import type {
  UEOut,
  SessionOut,
  ProfessorJustificationOut,
  SessionCodeWithDisplay,
  ProfessorEnrollUEResponse,
  ProfessorUeStats,
  ProfessorUePresenceSeries,
  SessionPresenceStudent,
  ManualPresenceCreate,
  PresenceOut,
  PresenceUpdate
} from "../types/professor";
import { assert } from "../utils/assert";

function assertArray<T>(value: unknown, name: string): asserts value is T[] {
  assert(Array.isArray(value), `${name} doit être un tableau`);
}

export async function professorGetUes(): Promise<UEOut[]> {
  const { data } = await apiClient.get<UEOut[]>("/professor/ues");
  assertArray<UEOut>(data, "professorGetUes.data");
  return data;
}

export async function professorGetAllUes(): Promise<UEOut[]> {
  const { data } = await apiClient.get<UEOut[]>("/professor/ues/all");
  assertArray<UEOut>(data, "professorGetAllUes.data");
  return data;
}

export async function professorEnrollUe(ueCode: string): Promise<ProfessorEnrollUEResponse> {
  assert(ueCode.trim().length > 0, "ueCode requis");
  const { data } = await apiClient.post<ProfessorEnrollUEResponse>("/professor/ues/enroll", {
    ue_code: ueCode
  });
  assert(typeof data?.detail === "string", "Réponse invalide");
  return data;
}

export async function professorUnenrollUe(ueCode: string): Promise<void> {
  assert(ueCode.trim().length > 0, "ueCode requis");
  await apiClient.delete(`/professor/ues/${encodeURIComponent(ueCode)}`);
}

export async function professorGetSessions(): Promise<SessionOut[]> {
  const { data } = await apiClient.get<SessionOut[]>("/professor/sessions");
  assertArray<SessionOut>(data, "professorGetSessions.data");
  return data;
}

export async function professorGenerateSessionCode(sessionId: string, validityMinutes?: number): Promise<SessionCodeWithDisplay> {
  assert(sessionId.trim().length > 0, "sessionId requis");
  const { data } = await apiClient.post<SessionCodeWithDisplay>(
    `/professor/sessions/${encodeURIComponent(sessionId)}/session-code`,
    null,
    { params: { validity_minutes: validityMinutes ?? undefined } }
  );
  assert(typeof data?.qr_payload === "string", "qr_payload manquant");
  return data;
}

export async function professorRevokeSessionCode(sessionCodeId: string): Promise<void> {
  assert(sessionCodeId.trim().length > 0, "sessionCodeId requis");
  await apiClient.post(`/professor/session-codes/${encodeURIComponent(sessionCodeId)}/revoke`);
}

export async function professorGetJustifications(): Promise<ProfessorJustificationOut[]> {
  const { data } = await apiClient.get<ProfessorJustificationOut[]>("/professor/justifications");
  assertArray<ProfessorJustificationOut>(data, "professorGetJustifications.data");
  return data;
}

export async function professorApproveJustification(justifId: string): Promise<void> {
  assert(justifId.trim().length > 0, "justifId requis");
  await apiClient.post(`/professor/justifications/${encodeURIComponent(justifId)}/approve`);
}

export async function professorRejectJustification(
  justifId: string,
  commentaireProfesseur?: string | null
): Promise<void> {
  assert(justifId.trim().length > 0, "justifId requis");
  const comment = commentaireProfesseur?.trim() || undefined;
  await apiClient.post(
    `/professor/justifications/${encodeURIComponent(justifId)}/reject`,
    null,
    { params: { commentaire_professeur: comment } }
  );
}

export async function professorGetStatsByUE(params?: {
  start?: string | null;
  end?: string | null;
}): Promise<ProfessorUeStats[]> {
  const { data } = await apiClient.get<ProfessorUeStats[]>("/professor/stats/by-ue", {
    params: {
      start: params?.start ?? undefined,
      end: params?.end ?? undefined
    }
  });
  assertArray<ProfessorUeStats>(data, "professorGetStatsByUE.data");
  return data;
}

export async function professorGetStatsByUEPresenceSeries(params?: {
  start?: string | null;
  end?: string | null;
  granularity?: "day" | "week" | "month" | "academic_year" | null;
}): Promise<ProfessorUePresenceSeries[]> {
  const { data } = await apiClient.get<ProfessorUePresenceSeries[]>("/professor/stats/by-ue/series", {
    params: {
      start: params?.start ?? undefined,
      end: params?.end ?? undefined,
      granularity: params?.granularity ?? undefined
    }
  });
  assertArray<ProfessorUePresenceSeries>(data, "professorGetStatsByUEPresenceSeries.data");
  return data;
}

export async function professorGetSessionPresences(sessionId: string): Promise<SessionPresenceStudent[]> {
  assert(sessionId.trim().length > 0, "sessionId requis");
  const { data } = await apiClient.get<SessionPresenceStudent[]>(
    `/professor/sessions/${encodeURIComponent(sessionId)}/presences`
  );
  assertArray<SessionPresenceStudent>(data, "professorGetSessionPresences.data");
  return data;
}

export async function professorMarkManualPresence(sessionId: string, payload: ManualPresenceCreate): Promise<PresenceOut> {
  assert(sessionId.trim().length > 0, "sessionId requis");
  assert(payload && typeof payload === "object", "payload requis");
  assert(payload.student_matricule?.trim().length > 0, "student_matricule requis");
  const { data } = await apiClient.post<PresenceOut>(
    `/professor/sessions/${encodeURIComponent(sessionId)}/presences/manual`,
    payload
  );
  assert(typeof data?.id === "string", "id manquant");
  return data;
}

export async function professorUpdatePresence(presenceId: string, payload: PresenceUpdate): Promise<PresenceOut> {
  assert(presenceId.trim().length > 0, "presenceId requis");
  assert(payload && typeof payload === "object", "payload requis");
  const { data } = await apiClient.patch<PresenceOut>(
    `/professor/presences/${encodeURIComponent(presenceId)}`,
    payload
  );
  assert(typeof data?.id === "string", "id manquant");
  return data;
}
