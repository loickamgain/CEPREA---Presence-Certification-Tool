// src/api/student.ts
import { http } from "./http";
import { Role } from "./auth";

/**
 * =========================================================
 * Types utilitaires
 * =========================================================
 * - Pydantic Decimal -> côté JSON : souvent number (ici backend fait float()).
 *   On accepte number | string par robustesse.
 * - date -> "YYYY-MM-DD"
 * - datetime -> ISO 8601 string
 */
type DecimalLike = number | string;
type ISODate = string;
type ISODateTime = string;

function assertNonEmptyString(v: unknown, name: string): asserts v is string {
  console.assert(typeof v === "string" && v.trim().length > 0, `[student] ${name} doit être une string non vide`);
}
function assertArray(v: unknown, name: string): asserts v is unknown[] {
  console.assert(Array.isArray(v), `[student] ${name} doit être un tableau`);
}

/**
 * Convertit optionnellement une Date JS en string ISO (datetime).
 * FastAPI accepte typiquement un datetime ISO en query param.
 */
function toIsoOrUndefined(d?: Date | string | null): string | undefined {
  if (!d) return undefined;
  if (typeof d === "string") return d;
  console.assert(d instanceof Date && !Number.isNaN(d.getTime()), "[student] Date invalide");
  return d.toISOString();
}

/**
 * =========================================================
 * Schémas TS alignés Pydantic (schema.py)
 * =========================================================
 */

/** UserOut */
export type UserOut = {
  matricule: string;
  nom: string;
  prenom: string;
  email: string;
  role: Role;
  status: string; // UserStatusEnum (string)
  date_naissance: ISODate;
  photo_url?: string | null;

  created_at: ISODateTime;
  updated_at: ISODateTime;
};

/** UserSelfUpdate */
export type UserSelfUpdate = {
  nom?: string | null;
  prenom?: string | null;
};

/** UEOut */
export type UEOut = {
  code: string;
  nom: string;
  credits?: number | null;
  bloc?: string | null;
  quadri?: number | null;
  nb_heures_cm?: DecimalLike | null;
  nb_heures_tp?: DecimalLike | null;
};

/** StudentUEOut */
export type StudentUEOut = {
  user_matricule: string;
  ue_code: string;
};

/** SessionOut */
export type UserMini = {
  matricule: string;
  nom: string;
  prenom: string;
  email: string;
  role: Role;
  photo_url?: string | null;
};

export type SessionOut = {
  id: string;
  ue_code: string;
  is_distance: boolean;
  location_nom?: string | null;
  session_type: string; // SessionTypeEnum
  jour: ISODate;
  start_time: string; // time
  end_time: string;   // time
  duree_heures?: DecimalLike | null;
  groupe?: string | null;

  location_key: string;
  profs: UserMini[];
};

/** PresenceOut */
export type PresenceOut = {
  id: string;
  student_matricule: string;
  session_id: string;
  status: string; // PresenceStatusEnum
  heures_comptees?: DecimalLike | null;
  horodatage: ISODateTime;
};

/** SessionCheckinRequest */
export type SessionCheckinRequest = {
  session_code_id: string;
};

/** StudentEnrollUERequest */
export type StudentEnrollUERequest = {
  ue_code: string;
};

/** JustificationDocumentCreate / Out */
export type JustificationDocumentCreate = {
  presence_id: string;
  justif_type: string; // JustifTypeEnum
  fichier_ref: string;
  intitule: string;
};

export type JustificationDocumentOut = {
  id: string;
  presence_id: string;
  justif_type: string; // JustifTypeEnum
  fichier_ref: string;
  intitule: string;
  date_depot: ISODateTime;
};

/** ReportOut */
export type ReportOut = {
  id: string;
  scope: string; // 'UE'/'ETUDIANT'/'GLOBAL'
  student_matricule?: string | null;
  ue_code?: string | null;

  periode_debut: ISODateTime;
  periode_fin: ISODateTime;

  heures_inscrites?: DecimalLike | null;
  heures_suivies?: DecimalLike | null;
  heures_excusees_parallele?: DecimalLike | null;
  heures_abs_justifiees?: DecimalLike | null;
  heures_abs_non_justifiees?: DecimalLike | null;

  par_type_cm?: Record<string, any> | null;
  par_type_tp?: Record<string, any> | null;

  generated_by: string;
  date_generation: ISODateTime;
};

/** StudentUeStats */
export type StudentUeStats = {
  ue_code: string;
  ue_intitule?: string | null;
  bloc?: string | null;

  heures_inscrites: DecimalLike;
  heures_suivies: DecimalLike;
  heures_excusees_parallele: DecimalLike;
  heures_abs_justifiees: DecimalLike;
  heures_abs_non_justifiees: DecimalLike;
};

export type StudentUePresencePoint = {
  date: ISODate;
  present: number;
  excuse_parallele: number;
  absence_justifiee: number;
  absence_non_justifiee: number;
};

export type StudentUePresenceSeries = {
  ue_code: string;
  ue_intitule?: string | null;
  points: StudentUePresencePoint[];
};

/**
 * =========================================================
 * 1) Profil étudiant
 * =========================================================
 * GET  /student/me   -> UserOut
 * PATCH /student/me  -> UserOut (payload UserSelfUpdate)
 */

export async function studentGetProfile(): Promise<UserOut> {
  const { data } = await http.get<UserOut>("/student/me");
  console.assert(typeof data?.matricule === "string", "[studentGetProfile] matricule manquant");
  return data;
}

export async function studentUpdateProfile(payload: UserSelfUpdate): Promise<UserOut> {
  console.assert(payload && typeof payload === "object", "[studentUpdateProfile] payload requis");
  if (payload.nom !== undefined && payload.nom !== null) {
    console.assert(typeof payload.nom === "string", "[studentUpdateProfile] nom invalide");
  }
  if (payload.prenom !== undefined && payload.prenom !== null) {
    console.assert(typeof payload.prenom === "string", "[studentUpdateProfile] prenom invalide");
  }

  const { data } = await http.patch<UserOut>("/student/me", payload);
  console.assert(typeof data?.matricule === "string", "[studentUpdateProfile] matricule manquant");
  return data;
}

/**
 * =========================================================
 * 2) UEs
 * =========================================================
 * GET  /student/ues/available -> List[UEOut]
 * GET  /student/ues/my        -> List[UEOut]  (IMPORTANT)
 * POST /student/ues/enroll    -> StudentUEOut
 */

export async function studentGetAvailableUEs(): Promise<UEOut[]> {
  const { data } = await http.get<UEOut[]>("/student/ues/available");
  assertArray(data, "studentGetAvailableUEs.data");
  return data;
}

export async function studentGetMyUEs(): Promise<UEOut[]> {
  const { data } = await http.get<UEOut[]>("/student/ues/my");
  assertArray(data, "studentGetMyUEs.data");
  return data;
}

export async function studentEnrollUE(payload: StudentEnrollUERequest): Promise<StudentUEOut> {
  console.assert(payload && typeof payload === "object", "[studentEnrollUE] payload requis");
  assertNonEmptyString(payload.ue_code, "payload.ue_code");

  const { data } = await http.post<StudentUEOut>("/student/ues/enroll", payload);

  console.assert(typeof data?.user_matricule === "string", "[studentEnrollUE] user_matricule manquant");
  console.assert(typeof data?.ue_code === "string", "[studentEnrollUE] ue_code manquant");
  return data;
}

export async function studentUnenrollUE(ue_code: string): Promise<void> {
  assertNonEmptyString(ue_code, "ue_code");
  await http.delete(`/student/ues/${encodeURIComponent(ue_code)}`);
}

/**
 * =========================================================
 * 3) Sessions
 * =========================================================
 * GET /student/sessions?start&end -> List[SessionOut]
 *
 * start/end: Optional[datetime]
 * - côté front, tu peux passer Date ou string ISO
 */

export async function studentGetSessions(params?: {
  start?: Date | string | null;
  end?: Date | string | null;
}): Promise<SessionOut[]> {
  const start = toIsoOrUndefined(params?.start);
  const end = toIsoOrUndefined(params?.end);

  // petite cohérence: si les deux existent, start < end
  if (start && end) {
    console.assert(new Date(start).getTime() < new Date(end).getTime(), "[studentGetSessions] start doit être < end");
  }

  const { data } = await http.get<SessionOut[]>("/student/sessions", {
    params: { start, end },
  });

  assertArray(data, "studentGetSessions.data");
  return data;
}

/**
 * =========================================================
 * 3bis) Présences (historique)
 * =========================================================
 * GET /student/sessions/presences?start&end -> List[PresenceOut]
 */

export async function studentGetPresences(params?: {
  start?: Date | string | null;
  end?: Date | string | null;
}): Promise<PresenceOut[]> {
  const start = toIsoOrUndefined(params?.start);
  const end = toIsoOrUndefined(params?.end);

  if (start && end) {
    console.assert(new Date(start).getTime() < new Date(end).getTime(), "[studentGetPresences] start doit être < end");
  }

  const { data } = await http.get<PresenceOut[]>("/student/sessions/presences", {
    params: { start, end },
  });

  assertArray(data, "studentGetPresences.data");
  return data;
}

/**
 * =========================================================
 * 4) Check-in
 * =========================================================
 * POST /student/presences/checkin -> PresenceOut
 * payload: SessionCheckinRequest { session_code_id }
 */

export async function studentCheckin(payload: SessionCheckinRequest): Promise<PresenceOut> {
  console.assert(payload && typeof payload === "object", "[studentCheckin] payload requis");
  assertNonEmptyString(payload.session_code_id, "payload.session_code_id");

  const { data } = await http.post<PresenceOut>("/student/presences/checkin", payload);
  console.assert(typeof data?.id === "string", "[studentCheckin] id manquant");
  console.assert(data?.status != null, "[studentCheckin] status manquant");
  return data;
}

/**
 * =========================================================
 * 5) Justificatifs
 * =========================================================
 * POST /student/justifications -> JustificationDocumentOut
 * GET  /student/justifications -> List[JustificationDocumentOut]
 *
 * IMPORTANT: ton endpoint prend du JSON JustificationDocumentCreate (pas upload).
 */

export async function studentGetJustifications(): Promise<JustificationDocumentOut[]> {
  const { data } = await http.get<JustificationDocumentOut[]>("/student/justifications");
  assertArray(data, "studentGetJustifications.data");
  return data;
}

export async function studentCreateJustification(
  payload: JustificationDocumentCreate
): Promise<JustificationDocumentOut> {
  console.assert(payload && typeof payload === "object", "[studentCreateJustification] payload requis");
  assertNonEmptyString(payload.presence_id, "payload.presence_id");
  assertNonEmptyString(payload.justif_type, "payload.justif_type");
  assertNonEmptyString(payload.fichier_ref, "payload.fichier_ref");
  assertNonEmptyString(payload.intitule, "payload.intitule");

  const { data } = await http.post<JustificationDocumentOut>("/student/justifications", payload);

  console.assert(typeof data?.id === "string", "[studentCreateJustification] id manquant");
  console.assert(typeof data?.presence_id === "string", "[studentCreateJustification] presence_id manquant");
  return data;
}

/**
 * =========================================================
 * 6) Stats personnelles
 * =========================================================
 * GET /student/stats?start&end -> ReportOut
 * GET /student/stats/by-ue?start&end -> List[StudentUeStats]
 */

export async function studentGetStats(params?: {
  start?: Date | string | null;
  end?: Date | string | null;
}): Promise<ReportOut> {
  const start = toIsoOrUndefined(params?.start);
  const end = toIsoOrUndefined(params?.end);

  if (start && end) {
    console.assert(new Date(start).getTime() < new Date(end).getTime(), "[studentGetStats] start doit être < end");
  }

  const { data } = await http.get<ReportOut>("/student/stats", {
    params: { start, end },
  });

  console.assert(typeof data?.id === "string", "[studentGetStats] id manquant");
  console.assert(typeof data?.scope === "string", "[studentGetStats] scope manquant");
  return data;
}

export async function studentGetStatsByUE(params?: {
  start?: Date | string | null;
  end?: Date | string | null;
}): Promise<StudentUeStats[]> {
  const start = toIsoOrUndefined(params?.start);
  const end = toIsoOrUndefined(params?.end);

  if (start && end) {
    console.assert(new Date(start).getTime() < new Date(end).getTime(), "[studentGetStatsByUE] start doit être < end");
  }

  const { data } = await http.get<StudentUeStats[]>("/student/stats/by-ue", {
    params: { start, end },
  });

  assertArray(data, "studentGetStatsByUE.data");
  return data;
}

export async function studentGetStatsByUEPresenceSeries(params?: {
  start?: Date | string | null;
  end?: Date | string | null;
  granularity?: "day" | "week" | "month" | "academic_year" | null;
}): Promise<StudentUePresenceSeries[]> {
  const start = toIsoOrUndefined(params?.start);
  const end = toIsoOrUndefined(params?.end);
  const granularity = params?.granularity ?? undefined;

  if (granularity !== undefined) {
    console.assert(
      granularity === "day" ||
      granularity === "week" ||
      granularity === "month" ||
      granularity === "academic_year",
      "[studentGetStatsByUEPresenceSeries] granularity invalide"
    );
  }

  if (start && end) {
    console.assert(new Date(start).getTime() < new Date(end).getTime(), "[studentGetStatsByUEPresenceSeries] start doit être < end");
  }

  const { data } = await http.get<StudentUePresenceSeries[]>("/student/stats/by-ue/series", {
    params: { start, end, granularity },
  });

  assertArray(data, "studentGetStatsByUEPresenceSeries.data");
  return data;
}
