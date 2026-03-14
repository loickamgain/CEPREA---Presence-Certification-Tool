export type DecimalLike = number | string;
export type ISODate = string;
export type ISODateTime = string;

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
  start_time: string;
  end_time: string;
  duree_heures?: DecimalLike | null;
  groupe?: string | null;
  location_key: string;
};

export type PresenceOut = {
  id: string;
  student_matricule: string;
  session_id: string;
  status: string;
  heures_comptees?: DecimalLike | null;
  horodatage: ISODateTime;
};

export type PresenceWithSessionOut = PresenceOut & {
  session?: SessionOut | null;
};

export type StudentUEOut = {
  user_matricule: string;
  ue_code: string;
};

export type SessionCheckinRequest = {
  session_code_id: string;
};

export type JustificationDocumentOut = {
  id: string;
  presence_id: string;
  justif_type: string;
  fichier_ref: string;
  intitule: string;
  date_depot: ISODateTime;
  decision_status?: "PENDING" | "APPROVED" | "REJECTED" | string;
  decision_comment?: string | null;
};

export type JustificationDocumentCreate = {
  presence_id: string;
  justif_type: string;
  fichier_ref: string;
  intitule: string;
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
  generated_by: string;
  date_generation: ISODateTime;
};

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
