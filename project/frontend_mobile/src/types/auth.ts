export type Role = "ETUDIANT" | "PROFESSEUR" | "SECRETARIAT" | "ADMIN";
export type UserStatus = "PENDING" | "ACTIVE" | "REFUSED" | "SUSPENDED";

export type LoginResponse = {
  access_token: string;
  token_type: "bearer" | string;
  role: Role;
  dashboard_path: string;
  matricule: string;
  email: string;
  status: UserStatus;
};

export type MeResponse = {
  matricule: string;
  nom: string;
  prenom: string;
  email: string;
  role: Role;
  status: UserStatus;
  date_naissance: string;
  photo_url?: string | null;
  created_at: string;
  updated_at: string;
};

export type RegisterRequest = {
  nom: string;
  prenom: string;
  date_naissance: string;
  role: Role;
  password: string;
};

export type RegisterResponse = MeResponse;

export type UserPhotoUpdateRequest = {
  photo_url?: string | null;
};
