export type DecimalLike = number | string;
export type ISODate = string;
export type ISODateTime = string;
export type TimeLike = string;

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

export type PresenceOut = {
  id: string;
  student_matricule: string;
  session_id: string;
  status: string;
  heures_comptees?: DecimalLike | null;
  horodatage: ISODateTime;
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

export type PresenceUpdate = {
  status?: string | null;
  heures_comptees?: DecimalLike | null;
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

export type ProfessorEnrollUEResponse = { detail: string };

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
