import type { AxiosInstance } from "axios";

type DecimalLike = number | string;
type ISODate = string;
type ISODateTime = string;
type TimeLike = string;

function assertNonEmptyString(v: unknown, name: string): asserts v is string {
  console.assert(typeof v === "string" && v.trim().length > 0, `[secretariat] ${name} doit être une string non vide`);
}
function assertArray<T>(v: unknown, name: string): asserts v is T[] {
  console.assert(Array.isArray(v), `[secretariat] ${name} doit être un tableau`);
}

function toIsoOrUndefined(d?: Date | string | null): string | undefined {
  if (!d) return undefined;
  if (typeof d === "string") return d;
  console.assert(d instanceof Date && !Number.isNaN(d.getTime()), "[secretariat] Date invalide");
  return d.toISOString();
}

export type UEOut = {
  code: string;
  nom: string;
  credits?: number | null;
  bloc?: string | null;
  quadri?: number | null;
  nb_heures_cm?: DecimalLike | null;
  nb_heures_tp?: DecimalLike | null;
};

export type UECreate = {
  code: string;
  nom: string;
  credits?: number | null;
  bloc?: string | null;
  quadri?: number | null;
  nb_heures_cm?: DecimalLike | null;
  nb_heures_tp?: DecimalLike | null;
};

export type UEUpdate = {
  nom?: string | null;
  credits?: number | null;
  bloc?: string | null;
  quadri?: number | null;
  nb_heures_cm?: DecimalLike | null;
  nb_heures_tp?: DecimalLike | null;
};

export type StudentUEOut = { user_matricule: string; ue_code: string };
export type TeacherUEOut = { user_matricule: string; ue_code: string };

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
};

export type SessionCreate = {
  ue_code: string;
  is_distance?: boolean | null;
  location_nom?: string | null;
  session_type: string;
  jour: ISODate;
  start_time: TimeLike;
  end_time: TimeLike;
  duree_heures?: DecimalLike | null;
  groupe?: string | null;
};

export type SessionUpdate = Partial<SessionCreate>;

export type PresenceOut = {
  id: string;
  student_matricule: string;
  session_id: string;
  status: string;
  heures_comptees?: DecimalLike | null;
  horodatage: ISODateTime;
};

export type ReportOut = {
  id: string;
  scope: string;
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

export type GlobalUeStats = {
  ue_code: string;
  ue_intitule?: string | null;
  bloc?: string | null;
  heures_inscrites: DecimalLike;
  heures_suivies: DecimalLike;
  heures_excusees_parallele: DecimalLike;
  heures_abs_justifiees: DecimalLike;
  heures_abs_non_justifiees: DecimalLike;
};

export type GlobalBlocStats = {
  bloc: string;
  heures_inscrites: DecimalLike;
  heures_suivies: DecimalLike;
  heures_excusees_parallele: DecimalLike;
  heures_abs_justifiees: DecimalLike;
  heures_abs_non_justifiees: DecimalLike;
};

export type GlobalProfessorStats = {
  prof_matricule: string;
  prof_nom?: string | null;
  prof_prenom?: string | null;
  heures_inscrites: DecimalLike;
  heures_suivies: DecimalLike;
  heures_excusees_parallele: DecimalLike;
  heures_abs_justifiees: DecimalLike;
  heures_abs_non_justifiees: DecimalLike;
};

export type StudentUeStatsForSecretariat = {
  student_matricule: string;
  ue_code: string;
  ue_intitule?: string | null;
  bloc?: string | null;
  heures_inscrites: DecimalLike;
  heures_suivies: DecimalLike;
  heures_excusees_parallele: DecimalLike;
  heures_abs_justifiees: DecimalLike;
  heures_abs_non_justifiees: DecimalLike;
};

export type StudentProfessorStatsForSecretariat = {
  student_matricule: string;
  prof_matricule: string;
  prof_nom?: string | null;
  prof_prenom?: string | null;
  heures_inscrites: DecimalLike;
  heures_suivies: DecimalLike;
  heures_excusees_parallele: DecimalLike;
  heures_abs_justifiees: DecimalLike;
  heures_abs_non_justifiees: DecimalLike;
};

export type StudentBlocStatsForSecretariat = {
  student_matricule: string;
  bloc: string;
  heures_inscrites: DecimalLike;
  heures_suivies: DecimalLike;
  heures_excusees_parallele: DecimalLike;
  heures_abs_justifiees: DecimalLike;
  heures_abs_non_justifiees: DecimalLike;
};

export function createSecretariatApi(http: AxiosInstance) {
  async function secretariatListUes(): Promise<UEOut[]> {
    const { data } = await http.get<UEOut[]>("/secretariat/ues");
    assertArray<UEOut>(data, "secretariatListUes.data");
    return data;
  }

  async function secretariatGetUe(code: string): Promise<UEOut> {
    assertNonEmptyString(code, "code");
    const { data } = await http.get<UEOut>(`/secretariat/ues/${encodeURIComponent(code)}`);
    console.assert(typeof data?.code === "string", "[secretariatGetUe] code manquant");
    return data;
  }

  async function secretariatCreateUe(payload: UECreate): Promise<UEOut> {
    console.assert(payload && typeof payload === "object", "[secretariatCreateUe] payload requis");
    assertNonEmptyString(payload.code, "payload.code");
    assertNonEmptyString(payload.nom, "payload.nom");
    const { data } = await http.post<UEOut>("/secretariat/ues", payload);
    console.assert(typeof data?.code === "string", "[secretariatCreateUe] code manquant");
    return data;
  }

  async function secretariatUpdateUe(code: string, payload: UEUpdate): Promise<UEOut> {
    assertNonEmptyString(code, "code");
    const { data } = await http.patch<UEOut>(`/secretariat/ues/${encodeURIComponent(code)}`, payload);
    console.assert(typeof data?.code === "string", "[secretariatUpdateUe] code manquant");
    return data;
  }

  async function secretariatDeleteUe(code: string): Promise<void> {
    assertNonEmptyString(code, "code");
    await http.delete(`/secretariat/ues/${encodeURIComponent(code)}`);
  }

  async function secretariatEnrollStudentUe(payload: { user_matricule: string; ue_code: string }): Promise<StudentUEOut> {
    assertNonEmptyString(payload.user_matricule, "payload.user_matricule");
    assertNonEmptyString(payload.ue_code, "payload.ue_code");
    const { data } = await http.post<StudentUEOut>("/secretariat/student-ues", payload);
    return data;
  }

  async function secretariatAssignTeacherUe(payload: { user_matricule: string; ue_code: string }): Promise<TeacherUEOut> {
    assertNonEmptyString(payload.user_matricule, "payload.user_matricule");
    assertNonEmptyString(payload.ue_code, "payload.ue_code");
    const { data } = await http.post<TeacherUEOut>("/secretariat/teacher-ues", payload);
    return data;
  }

  async function secretariatCreateSession(payload: SessionCreate): Promise<SessionOut> {
    console.assert(payload && typeof payload === "object", "[secretariatCreateSession] payload requis");
    assertNonEmptyString(payload.ue_code, "payload.ue_code");
    const { data } = await http.post<SessionOut>("/secretariat/sessions", payload);
    return data;
  }

  async function secretariatListSessions(params?: {
    start?: Date | string | null;
    end?: Date | string | null;
    ue_code?: string | null;
    heure_min?: TimeLike | null;
    heure_max?: TimeLike | null;
  }): Promise<SessionOut[]> {
    const start = toIsoOrUndefined(params?.start);
    const end = toIsoOrUndefined(params?.end);
    const { data } = await http.get<SessionOut[]>("/secretariat/sessions", {
      params: {
        start,
        end,
        ue_code: params?.ue_code ?? undefined,
        heure_min: params?.heure_min ?? undefined,
        heure_max: params?.heure_max ?? undefined,
      },
    });
    assertArray<SessionOut>(data, "secretariatListSessions.data");
    return data;
  }

  async function secretariatCountSessions(): Promise<{ count: number }> {
    const { data } = await http.get<{ count: number }>("/secretariat/sessions/count");
    console.assert(typeof data?.count === "number", "[secretariatCountSessions] count manquant");
    return data;
  }

  async function secretariatGetSession(session_id: string): Promise<SessionOut> {
    assertNonEmptyString(session_id, "session_id");
    const { data } = await http.get<SessionOut>(`/secretariat/sessions/${encodeURIComponent(session_id)}`);
    return data;
  }

  async function secretariatUpdateSession(session_id: string, payload: SessionUpdate): Promise<SessionOut> {
    assertNonEmptyString(session_id, "session_id");
    const { data } = await http.patch<SessionOut>(`/secretariat/sessions/${encodeURIComponent(session_id)}`, payload);
    return data;
  }

  async function secretariatDeleteSession(session_id: string): Promise<void> {
    assertNonEmptyString(session_id, "session_id");
    await http.delete(`/secretariat/sessions/${encodeURIComponent(session_id)}`);
  }

  async function secretariatListPresences(params?: {
    student_matricule?: string | null;
    ue_code?: string | null;
    start?: Date | string | null;
    end?: Date | string | null;
    heure_min?: TimeLike | null;
    heure_max?: TimeLike | null;
  }): Promise<PresenceOut[]> {
    const { data } = await http.get<PresenceOut[]>("/secretariat/presences", {
      params: {
        student_matricule: params?.student_matricule ?? undefined,
        ue_code: params?.ue_code ?? undefined,
        start: toIsoOrUndefined(params?.start),
        end: toIsoOrUndefined(params?.end),
        heure_min: params?.heure_min ?? undefined,
        heure_max: params?.heure_max ?? undefined,
      },
    });
    assertArray<PresenceOut>(data, "secretariatListPresences.data");
    return data;
  }

  async function secretariatReportGlobal(params: { start: Date | string; end: Date | string; heure_min?: TimeLike | null; heure_max?: TimeLike | null; }): Promise<ReportOut> {
    const { data } = await http.post<ReportOut>("/secretariat/reports/global", null, {
      params: {
        start: toIsoOrUndefined(params.start),
        end: toIsoOrUndefined(params.end),
        heure_min: params.heure_min ?? undefined,
        heure_max: params.heure_max ?? undefined,
      },
    });
    return data;
  }

  async function secretariatReportGlobalByUe(params: { start: Date | string; end: Date | string; heure_min?: TimeLike | null; heure_max?: TimeLike | null; }): Promise<GlobalUeStats[]> {
    const { data } = await http.post<GlobalUeStats[]>("/secretariat/reports/global/by-ue", null, {
      params: {
        start: toIsoOrUndefined(params.start),
        end: toIsoOrUndefined(params.end),
        heure_min: params.heure_min ?? undefined,
        heure_max: params.heure_max ?? undefined,
      },
    });
    assertArray<GlobalUeStats>(data, "secretariatReportGlobalByUe.data");
    return data;
  }

  async function secretariatReportGlobalByBloc(params: { start: Date | string; end: Date | string; heure_min?: TimeLike | null; heure_max?: TimeLike | null; }): Promise<GlobalBlocStats[]> {
    const { data } = await http.post<GlobalBlocStats[]>("/secretariat/reports/global/by-bloc", null, {
      params: {
        start: toIsoOrUndefined(params.start),
        end: toIsoOrUndefined(params.end),
        heure_min: params.heure_min ?? undefined,
        heure_max: params.heure_max ?? undefined,
      },
    });
    assertArray<GlobalBlocStats>(data, "secretariatReportGlobalByBloc.data");
    return data;
  }

  async function secretariatReportGlobalByProfessor(params: { start: Date | string; end: Date | string; heure_min?: TimeLike | null; heure_max?: TimeLike | null; }): Promise<GlobalProfessorStats[]> {
    const { data } = await http.post<GlobalProfessorStats[]>("/secretariat/reports/global/by-professor", null, {
      params: {
        start: toIsoOrUndefined(params.start),
        end: toIsoOrUndefined(params.end),
        heure_min: params.heure_min ?? undefined,
        heure_max: params.heure_max ?? undefined,
      },
    });
    assertArray<GlobalProfessorStats>(data, "secretariatReportGlobalByProfessor.data");
    return data;
  }

  async function secretariatExportGlobalCsv(params: { start: Date | string; end: Date | string; heure_min?: TimeLike | null; heure_max?: TimeLike | null; }): Promise<Blob> {
    const res = await http.post("/secretariat/reports/global/export/csv", null, {
      params: {
        start: toIsoOrUndefined(params.start),
        end: toIsoOrUndefined(params.end),
        heure_min: params.heure_min ?? undefined,
        heure_max: params.heure_max ?? undefined,
      },
      responseType: "blob",
    });
    return res.data as Blob;
  }

  async function secretariatExportGlobalPdf(params: { start: Date | string; end: Date | string; heure_min?: TimeLike | null; heure_max?: TimeLike | null; }): Promise<Blob> {
    const res = await http.post("/secretariat/reports/global/export/pdf", null, {
      params: {
        start: toIsoOrUndefined(params.start),
        end: toIsoOrUndefined(params.end),
        heure_min: params.heure_min ?? undefined,
        heure_max: params.heure_max ?? undefined,
      },
      responseType: "blob",
    });
    return res.data as Blob;
  }

  async function secretariatReportStudent(student_matricule: string, params: { start: Date | string; end: Date | string; heure_min?: TimeLike | null; heure_max?: TimeLike | null; }): Promise<ReportOut> {
    assertNonEmptyString(student_matricule, "student_matricule");
    const { data } = await http.post<ReportOut>(`/secretariat/reports/student/${encodeURIComponent(student_matricule)}`, null, {
      params: {
        start: toIsoOrUndefined(params.start),
        end: toIsoOrUndefined(params.end),
        heure_min: params.heure_min ?? undefined,
        heure_max: params.heure_max ?? undefined,
      },
    });
    return data;
  }

  async function secretariatReportStudentByUe(student_matricule: string, params: { start: Date | string; end: Date | string; heure_min?: TimeLike | null; heure_max?: TimeLike | null; }): Promise<StudentUeStatsForSecretariat[]> {
    assertNonEmptyString(student_matricule, "student_matricule");
    const { data } = await http.post<StudentUeStatsForSecretariat[]>(`/secretariat/reports/student/${encodeURIComponent(student_matricule)}/by-ue`, null, {
      params: {
        start: toIsoOrUndefined(params.start),
        end: toIsoOrUndefined(params.end),
        heure_min: params.heure_min ?? undefined,
        heure_max: params.heure_max ?? undefined,
      },
    });
    assertArray<StudentUeStatsForSecretariat>(data, "secretariatReportStudentByUe.data");
    return data;
  }

  async function secretariatReportStudentByProfessor(student_matricule: string, params: { start: Date | string; end: Date | string; heure_min?: TimeLike | null; heure_max?: TimeLike | null; }): Promise<StudentProfessorStatsForSecretariat[]> {
    assertNonEmptyString(student_matricule, "student_matricule");
    const { data } = await http.post<StudentProfessorStatsForSecretariat[]>(`/secretariat/reports/student/${encodeURIComponent(student_matricule)}/by-professor`, null, {
      params: {
        start: toIsoOrUndefined(params.start),
        end: toIsoOrUndefined(params.end),
        heure_min: params.heure_min ?? undefined,
        heure_max: params.heure_max ?? undefined,
      },
    });
    assertArray<StudentProfessorStatsForSecretariat>(data, "secretariatReportStudentByProfessor.data");
    return data;
  }

  async function secretariatReportStudentByBloc(student_matricule: string, params: { start: Date | string; end: Date | string; heure_min?: TimeLike | null; heure_max?: TimeLike | null; }): Promise<StudentBlocStatsForSecretariat[]> {
    assertNonEmptyString(student_matricule, "student_matricule");
    const { data } = await http.post<StudentBlocStatsForSecretariat[]>(`/secretariat/reports/student/${encodeURIComponent(student_matricule)}/by-bloc`, null, {
      params: {
        start: toIsoOrUndefined(params.start),
        end: toIsoOrUndefined(params.end),
        heure_min: params.heure_min ?? undefined,
        heure_max: params.heure_max ?? undefined,
      },
    });
    assertArray<StudentBlocStatsForSecretariat>(data, "secretariatReportStudentByBloc.data");
    return data;
  }

  async function secretariatExportStudentCsv(student_matricule: string, params: { start: Date | string; end: Date | string; heure_min?: TimeLike | null; heure_max?: TimeLike | null; }): Promise<Blob> {
    assertNonEmptyString(student_matricule, "student_matricule");
    const res = await http.post(`/secretariat/reports/student/${encodeURIComponent(student_matricule)}/export/csv`, null, {
      params: {
        start: toIsoOrUndefined(params.start),
        end: toIsoOrUndefined(params.end),
        heure_min: params.heure_min ?? undefined,
        heure_max: params.heure_max ?? undefined,
      },
      responseType: "blob",
    });
    return res.data as Blob;
  }

  async function secretariatExportStudentPdf(student_matricule: string, params: { start: Date | string; end: Date | string; heure_min?: TimeLike | null; heure_max?: TimeLike | null; }): Promise<Blob> {
    assertNonEmptyString(student_matricule, "student_matricule");
    const res = await http.post(`/secretariat/reports/student/${encodeURIComponent(student_matricule)}/export/pdf`, null, {
      params: {
        start: toIsoOrUndefined(params.start),
        end: toIsoOrUndefined(params.end),
        heure_min: params.heure_min ?? undefined,
        heure_max: params.heure_max ?? undefined,
      },
      responseType: "blob",
    });
    return res.data as Blob;
  }

  async function secretariatListReportsHistory(params?: {
    scope?: string | null;
    student_matricule?: string | null;
    start?: Date | string | null;
    end?: Date | string | null;
    limit?: number | null;
    offset?: number | null;
  }): Promise<ReportOut[]> {
    const { data } = await http.get<ReportOut[]>("/secretariat/reports/history", {
      params: {
        scope: params?.scope ?? undefined,
        student_matricule: params?.student_matricule ?? undefined,
        start: toIsoOrUndefined(params?.start ?? undefined),
        end: toIsoOrUndefined(params?.end ?? undefined),
        limit: params?.limit ?? undefined,
        offset: params?.offset ?? undefined,
      },
    });
    assertArray<ReportOut>(data, "secretariatListReportsHistory.data");
    return data;
  }

  return {
    secretariatListUes,
    secretariatGetUe,
    secretariatCreateUe,
    secretariatUpdateUe,
    secretariatDeleteUe,
    secretariatEnrollStudentUe,
    secretariatAssignTeacherUe,
    secretariatCreateSession,
    secretariatListSessions,
    secretariatCountSessions,
    secretariatGetSession,
    secretariatUpdateSession,
    secretariatDeleteSession,
    secretariatListPresences,
    secretariatReportGlobal,
    secretariatReportGlobalByUe,
    secretariatReportGlobalByBloc,
    secretariatReportGlobalByProfessor,
    secretariatExportGlobalCsv,
    secretariatExportGlobalPdf,
    secretariatReportStudent,
    secretariatReportStudentByUe,
    secretariatReportStudentByProfessor,
    secretariatReportStudentByBloc,
    secretariatExportStudentCsv,
    secretariatExportStudentPdf,
    secretariatListReportsHistory,
  };
}
