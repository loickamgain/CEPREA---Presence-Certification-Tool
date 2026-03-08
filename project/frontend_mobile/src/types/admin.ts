import type { Role, UserStatus } from "./auth";

export type ISODate = string;
export type ISODateTime = string;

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

export type AdminOverviewStats = {
  total_users: number;
  users_by_role: Record<string, number>;
  users_by_status: Record<string, number>;
  total_ues: number;
  total_sessions: number;
  total_presences: number;
  total_reports: number;
};

export type AdminUpdateUserRequest = {
  nom?: string | null;
  prenom?: string | null;
  status?: string | null;
  password?: string | null;
};

export type AdminCreateUserRequest = {
  nom: string;
  prenom: string;
  date_naissance: ISODate;
  role: Role;
  password: string;
  email?: string | null;
  matricule?: string | null;
  status?: UserStatus | null;
};
