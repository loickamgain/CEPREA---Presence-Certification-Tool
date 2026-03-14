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

export type SecretariatAssignableUser = {
  matricule: string;
  nom: string;
  prenom: string;
  email: string;
  role: "ETUDIANT" | "PROFESSEUR" | "SECRETARIAT" | "ADMIN";
  photo_url?: string | null;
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
