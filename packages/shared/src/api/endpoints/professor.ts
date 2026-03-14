import type { AxiosInstance } from "axios";
import type { Role } from "./auth";

type DecimalLike = number | string;
type ISODate = string;
type ISODateTime = string;
type TimeLike = string;

function assertNonEmptyString(v: unknown, name: string): asserts v is string {
  console.assert(typeof v === "string" && v.trim().length > 0, `[professor] ${name} doit être une string non vide`);
}
function assertArray<T>(v: unknown, name: string): asserts v is T[] {
  console.assert(Array.isArray(v), `[professor] ${name} doit être un tableau`);
}

function toIsoOrUndefined(d?: Date | string | null): string | undefined {
  if (!d) return undefined;
  if (typeof d === "string") return d;
  console.assert(d instanceof Date && !Number.isNaN(d.getTime()), "[professor] Date invalide");
  return d.toISOString();
}

export type UserMini = {
  matricule: string;
  nom: string;
  prenom: string;
  email: string;
  role: Role;
  photo_url?: string | null;
};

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

export type UserSelfUpdate = {
  nom?: string | null;
  prenom?: string | null;
  date_naissance?: ISODate | null;
};

export type UEOut = {
  code: string;
  nom: string;
  credits?: number | null;
  bloc?: string | null;
  quadri?: number | null;
  nb_heures_cm?: DecimalLike | null;
  nb_heures_tp?: DecimalLike | null;
};

export type SessionOut = {
  id: string;
  ue_code: string;
  is_distance: boolean;
  location_nom?: string | null;
  session_type: string;
  jour: ISODate;
  start_time: TimeLike;
  end_time: TimeLike;
  duree_heures?: DecimalLike | null;
  groupe?: string | null;
  location_key: string;
  profs: UserMini[];
};

export type PresenceOut = {
  id: string;
  student_matricule: string;
  session_id: string;
  status: string;
  heures_comptees?: DecimalLike | null;
  horodatage: ISODateTime;
};

export type PresenceUpdate = {
  status?: string | null;
  heures_comptees?: DecimalLike | null;
};

export type ProfessorEnrollUERequest = {
  ue_code: string;
};

export type SessionPresenceStudent = {
  student_matricule: string;
  student_nom: string;
  student_prenom: string;
  presence_id?: string | null;
  status?: string | null;
  heures_comptees?: DecimalLike | null;
};

export type ManualPresenceCreate = {
  student_matricule: string;
  status?: string;
  heures_comptees?: DecimalLike | null;
};

export type JustificationDocumentOut = {
  id: string;
  presence_id: string;
  justif_type: string;
  fichier_ref: string;
  intitule: string;
  date_depot: ISODateTime;
};

export type ProfessorJustificationOut = {
  id: string;
  presence_id: string;
  justif_type: string;
  fichier_ref: string;
  intitule: string;
  date_depot: ISODateTime;
  presence_status: string;
  student_matricule: string;
  session_id: string;
  ue_code: string;
  session_jour: ISODate;
  session_start_time: TimeLike;
  session_end_time: TimeLike;
};

export type SessionCodeOut = {
  id: string;
  session_id: string;
  nonce: string;
  signature: string;
  expires_at: ISODateTime;
  consumed: boolean;
  consumed_at?: ISODateTime | null;
};

export type SessionCodeWithDisplay = {
  session_code: SessionCodeOut;
  code_alphanum: string;
  qr_payload: string;
};

export type ProfessorUeStats = {
  ue_code: string;
  ue_nom?: string | null;
  heures_inscrites: DecimalLike;
  heures_suivies: DecimalLike;
};

export type ProfessorUePresencePoint = {
  date: ISODate;
  present: number;
  excuse_parallele: number;
  absence_justifiee: number;
  absence_non_justifiee: number;
};

export type ProfessorUePresenceSeries = {
  ue_code: string;
  ue_nom?: string | null;
  points: ProfessorUePresencePoint[];
};

export type ProfessorEnrollUEResponse = { detail: string };

export function createProfessorApi(http: AxiosInstance) {
  async function professorGetProfile(): Promise<UserOut> {
    const { data } = await http.get<UserOut>("/professor/me");
    console.assert(typeof data?.matricule === "string", "[professorGetProfile] matricule manquant");
    console.assert(data?.role === "PROFESSEUR", "[professorGetProfile] role inattendu (doit être PROFESSEUR)");
    return data;
  }

  async function professorUpdateProfile(payload: UserSelfUpdate): Promise<UserOut> {
    console.assert(payload && typeof payload === "object", "[professorUpdateProfile] payload requis");
    console.assert(payload.date_naissance == null, "[professorUpdateProfile] Ne pas envoyer date_naissance (backend refuse).");

    if (payload.nom !== undefined && payload.nom !== null) {
      console.assert(typeof payload.nom === "string", "[professorUpdateProfile] nom invalide");
    }
    if (payload.prenom !== undefined && payload.prenom !== null) {
      console.assert(typeof payload.prenom === "string", "[professorUpdateProfile] prenom invalide");
    }

    const { data } = await http.patch<UserOut>("/professor/me", payload);
    console.assert(typeof data?.matricule === "string", "[professorUpdateProfile] matricule manquant");
    return data;
  }

  async function professorGetUEs(): Promise<UEOut[]> {
    const { data } = await http.get<UEOut[]>("/professor/ues");
    assertArray<UEOut>(data, "professorGetUEs.data");
    return data;
  }

  async function professorGetAllUEs(): Promise<UEOut[]> {
    const { data } = await http.get<UEOut[]>("/professor/ues/all");
    assertArray<UEOut>(data, "professorGetAllUEs.data");
    return data;
  }

  async function professorEnrollUE(payload: ProfessorEnrollUERequest): Promise<ProfessorEnrollUEResponse> {
    console.assert(payload && typeof payload === "object", "[professorEnrollUE] payload requis");
    assertNonEmptyString(payload.ue_code, "payload.ue_code");

    const { data } = await http.post<ProfessorEnrollUEResponse>("/professor/ues/enroll", payload);
    console.assert(typeof data?.detail === "string", "[professorEnrollUE] detail manquant");
    return data;
  }

  async function professorUnenrollUE(ue_code: string): Promise<void> {
    assertNonEmptyString(ue_code, "ue_code");
    await http.delete(`/professor/ues/${encodeURIComponent(ue_code)}`);
  }

  async function professorGetSessions(params?: {
    start?: Date | string | null;
    end?: Date | string | null;
    ue_code?: string | null;
    heure_min?: TimeLike | null;
    heure_max?: TimeLike | null;
  }): Promise<SessionOut[]> {
    const start = toIsoOrUndefined(params?.start);
    const end = toIsoOrUndefined(params?.end);

    if (start && end) {
      console.assert(new Date(start).getTime() < new Date(end).getTime(), "[professorGetSessions] start doit être < end");
    }

    const ue_code = params?.ue_code ?? undefined;
    if (ue_code != null) assertNonEmptyString(ue_code, "params.ue_code");

    const heure_min = params?.heure_min ?? undefined;
    const heure_max = params?.heure_max ?? undefined;
    if (heure_min && heure_max) {
      console.assert(heure_min < heure_max, "[professorGetSessions] heure_min doit être < heure_max (format HH:MM[:SS])");
    }

    const { data } = await http.get<SessionOut[]>("/professor/sessions", {
      params: { start, end, ue_code, heure_min, heure_max },
    });

    assertArray<SessionOut>(data, "professorGetSessions.data");
    return data;
  }

  async function professorGenerateSessionCode(args: {
    session_id: string;
    validity_minutes?: number | null;
  }): Promise<SessionCodeWithDisplay> {
    console.assert(args && typeof args === "object", "[professorGenerateSessionCode] args requis");
    assertNonEmptyString(args.session_id, "args.session_id");

    const validity_minutes = args.validity_minutes ?? undefined;
    if (validity_minutes !== undefined) {
      console.assert(Number.isInteger(validity_minutes) && validity_minutes > 0, "[professorGenerateSessionCode] validity_minutes doit être un int > 0");
    }

    const { data } = await http.post<SessionCodeWithDisplay>(
      `/professor/sessions/${encodeURIComponent(args.session_id)}/session-code`,
      null,
      { params: { validity_minutes } }
    );

    console.assert(typeof data?.qr_payload === "string", "[professorGenerateSessionCode] qr_payload manquant");
    console.assert(typeof data?.code_alphanum === "string", "[professorGenerateSessionCode] code_alphanum manquant");
    console.assert(typeof data?.session_code?.id === "string", "[professorGenerateSessionCode] session_code.id manquant");
    return data;
  }

  async function professorRevokeSessionCode(session_code_id: string): Promise<SessionCodeOut> {
    assertNonEmptyString(session_code_id, "session_code_id");

    const { data } = await http.post<SessionCodeOut>(
      `/professor/session-codes/${encodeURIComponent(session_code_id)}/revoke`
    );

    console.assert(typeof data?.id === "string", "[professorRevokeSessionCode] id manquant");
    return data;
  }

  async function professorGetSessionPresences(session_id: string): Promise<SessionPresenceStudent[]> {
    assertNonEmptyString(session_id, "session_id");

    const { data } = await http.get<SessionPresenceStudent[]>(
      `/professor/sessions/${encodeURIComponent(session_id)}/presences`
    );

    assertArray<SessionPresenceStudent>(data, "professorGetSessionPresences.data");
    return data;
  }

  async function professorMarkManualPresence(args: {
    session_id: string;
    payload: ManualPresenceCreate;
  }): Promise<PresenceOut> {
    console.assert(args && typeof args === "object", "[professorMarkManualPresence] args requis");
    assertNonEmptyString(args.session_id, "args.session_id");

    const p = args.payload;
    console.assert(p && typeof p === "object", "[professorMarkManualPresence] payload requis");
    assertNonEmptyString(p.student_matricule, "payload.student_matricule");

    const { data } = await http.post<PresenceOut>(
      `/professor/sessions/${encodeURIComponent(args.session_id)}/presences/manual`,
      p
    );

    console.assert(typeof data?.id === "string", "[professorMarkManualPresence] id manquant");
    return data;
  }

  async function professorUpdatePresence(presence_id: string, payload: PresenceUpdate): Promise<PresenceOut> {
    assertNonEmptyString(presence_id, "presence_id");
    console.assert(payload && typeof payload === "object", "[professorUpdatePresence] payload requis");

    if (payload.status !== undefined && payload.status !== null) {
      assertNonEmptyString(payload.status, "payload.status");
    }
    if (payload.heures_comptees !== undefined && payload.heures_comptees !== null) {
      console.assert(
        typeof payload.heures_comptees === "number" || typeof payload.heures_comptees === "string",
        "[professorUpdatePresence] heures_comptees doit être number|string"
      );
    }

    const { data } = await http.patch<PresenceOut>(
      `/professor/presences/${encodeURIComponent(presence_id)}`,
      payload
    );

    console.assert(typeof data?.id === "string", "[professorUpdatePresence] id manquant");
    return data;
  }

  async function professorGetJustifications(params?: {
    session_id?: string | null;
    ue_code?: string | null;
  }): Promise<ProfessorJustificationOut[]> {
    const session_id = params?.session_id ?? undefined;
    const ue_code = params?.ue_code ?? undefined;

    if (session_id != null) assertNonEmptyString(session_id, "params.session_id");
    if (ue_code != null) assertNonEmptyString(ue_code, "params.ue_code");

    const { data } = await http.get<ProfessorJustificationOut[]>("/professor/justifications", {
      params: { session_id, ue_code },
    });

    assertArray<ProfessorJustificationOut>(data, "professorGetJustifications.data");
    return data;
  }

  async function professorApproveJustification(justif_id: string): Promise<PresenceOut> {
    assertNonEmptyString(justif_id, "justif_id");

    const { data } = await http.post<PresenceOut>(
      `/professor/justifications/${encodeURIComponent(justif_id)}/approve`
    );

    console.assert(typeof data?.id === "string", "[professorApproveJustification] presence.id manquant");
    return data;
  }

  async function professorRejectJustification(
    justif_id: string,
    commentaire_professeur?: string | null
  ): Promise<PresenceOut> {
    assertNonEmptyString(justif_id, "justif_id");
    const comment = commentaire_professeur?.trim() || undefined;
    if (comment) {
      console.assert(comment.length <= 1200, "[professorRejectJustification] commentaire trop long");
    }

    const { data } = await http.post<PresenceOut>(
      `/professor/justifications/${encodeURIComponent(justif_id)}/reject`,
      null,
      { params: { commentaire_professeur: comment } }
    );

    console.assert(typeof data?.id === "string", "[professorRejectJustification] presence.id manquant");
    return data;
  }

  async function professorGetStatsByUE(params?: {
    start?: Date | string | null;
    end?: Date | string | null;
  }): Promise<ProfessorUeStats[]> {
    const start = toIsoOrUndefined(params?.start);
    const end = toIsoOrUndefined(params?.end);

    if (start && end) {
      console.assert(new Date(start).getTime() < new Date(end).getTime(), "[professorGetStatsByUE] start doit être < end");
    }

    const { data } = await http.get<ProfessorUeStats[]>("/professor/stats/by-ue", {
      params: { start, end },
    });

    assertArray<ProfessorUeStats>(data, "professorGetStatsByUE.data");
    return data;
  }

  async function professorGetStatsByUEPresenceSeries(params?: {
    start?: Date | string | null;
    end?: Date | string | null;
    granularity?: "day" | "week" | "month" | "academic_year" | null;
  }): Promise<ProfessorUePresenceSeries[]> {
    const start = toIsoOrUndefined(params?.start);
    const end = toIsoOrUndefined(params?.end);
    const granularity = params?.granularity ?? undefined;

    if (granularity !== undefined) {
      console.assert(
        granularity === "day" ||
          granularity === "week" ||
          granularity === "month" ||
          granularity === "academic_year",
        "[professorGetStatsByUEPresenceSeries] granularity invalide"
      );
    }

    if (start && end) {
      console.assert(new Date(start).getTime() < new Date(end).getTime(), "[professorGetStatsByUEPresenceSeries] start doit être < end");
    }

    const { data } = await http.get<ProfessorUePresenceSeries[]>("/professor/stats/by-ue/series", {
      params: { start, end, granularity },
    });

    assertArray<ProfessorUePresenceSeries>(data, "professorGetStatsByUEPresenceSeries.data");
    return data;
  }

  return {
    professorGetProfile,
    professorUpdateProfile,
    professorGetUEs,
    professorGetAllUEs,
    professorEnrollUE,
    professorUnenrollUE,
    professorGetSessions,
    professorGenerateSessionCode,
    professorRevokeSessionCode,
    professorGetSessionPresences,
    professorMarkManualPresence,
    professorUpdatePresence,
    professorGetJustifications,
    professorApproveJustification,
    professorRejectJustification,
    professorGetStatsByUE,
    professorGetStatsByUEPresenceSeries,
  };
}
