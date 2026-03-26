import type { NavigatorScreenParams } from "@react-navigation/native";

export type RootStackParamList = {
  Auth: undefined;
  App: undefined;
};

export type AuthStackParamList = {
  Login: undefined;
};

export type StudentStackParamList = {
  StudentDashboard: undefined;
  StudentSessions: undefined;
  StudentUesAvailable: undefined;
  StudentUesMy: undefined;
  StudentPresences: undefined;
  StudentJustifications: undefined;
  StudentStatsByUe: undefined;
};

export type ProfessorStackParamList = {
  ProfessorDashboard: undefined;
  ProfessorUes: undefined;
  ProfessorUeEnroll: undefined;
  ProfessorSessions: undefined;
  ProfessorSessionCode: { sessionId: string };
  ProfessorSessionPresences: { sessionId: string };
  ProfessorManualPresence: { sessionId: string };
  ProfessorPresenceUpdate: { presenceId: string; status?: string | null; heures_comptees?: number | string | null };
  ProfessorJustifications: undefined;
  ProfessorStatsByUe: undefined;
};

export type SecretariatStackParamList = {
  SecretariatDashboard: undefined;
  SecretariatUes: undefined;
  SecretariatUeDetail: { ueCode: string };
  SecretariatSessions: undefined;
  SecretariatPresences: undefined;
  SecretariatReports: undefined;
};

export type AdminStackParamList = {
  AdminDashboard: undefined;
  AdminUsers: undefined;
  AdminUserDetail: { matricule: string };
  AdminUserEdit: { matricule: string };
};

export type StudentTabParamList = {
  StudentHome: NavigatorScreenParams<StudentStackParamList>;
  StudentCalendar: NavigatorScreenParams<StudentStackParamList>;
  StudentStats: undefined;
  StudentScan: undefined;
  Inbox: undefined;
  Profile: undefined;
};

export type ProfessorTabParamList = {
  ProfessorHome: NavigatorScreenParams<ProfessorStackParamList>;
  ProfessorCalendar: NavigatorScreenParams<ProfessorStackParamList>;
  ProfessorStats: undefined;
  Inbox: undefined;
  Profile: undefined;
};

export type SecretariatTabParamList = {
  SecretariatHome: NavigatorScreenParams<SecretariatStackParamList>;
  SecretariatAssignments: undefined;
  Inbox: undefined;
  Profile: undefined;
};

export type AdminTabParamList = {
  AdminHome: NavigatorScreenParams<AdminStackParamList>;
  Inbox: undefined;
  Profile: undefined;
};
