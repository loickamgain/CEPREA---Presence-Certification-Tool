import { createSecretariatApi } from "@shared/api/endpoints/secretariat";
import type {
  GlobalBlocStats,
  GlobalProfessorStats,
  GlobalUeStats,
  PresenceOut,
  ReportOut,
  SessionCreate,
  SessionOut,
  SessionUpdate,
  StudentBlocStatsForSecretariat,
  StudentProfessorStatsForSecretariat,
  StudentUeStatsForSecretariat,
  StudentUEOut,
  TeacherUEOut,
  UECreate,
  UEOut,
  UEUpdate,
} from "@shared/api/endpoints/secretariat";
import { http } from "./http";

const api = createSecretariatApi(http);

export const secretariatListUes = api.secretariatListUes;
export const secretariatGetUe = api.secretariatGetUe;
export const secretariatCreateUe = api.secretariatCreateUe;
export const secretariatUpdateUe = api.secretariatUpdateUe;
export const secretariatDeleteUe = api.secretariatDeleteUe;
export const secretariatEnrollStudentUe = api.secretariatEnrollStudentUe;
export const secretariatAssignTeacherUe = api.secretariatAssignTeacherUe;
export const secretariatCreateSession = api.secretariatCreateSession;
export const secretariatListSessions = api.secretariatListSessions;
export const secretariatCountSessions = api.secretariatCountSessions;
export const secretariatGetSession = api.secretariatGetSession;
export const secretariatUpdateSession = api.secretariatUpdateSession;
export const secretariatDeleteSession = api.secretariatDeleteSession;
export const secretariatListPresences = api.secretariatListPresences;
export const secretariatReportGlobal = api.secretariatReportGlobal;
export const secretariatReportGlobalByUe = api.secretariatReportGlobalByUe;
export const secretariatReportGlobalByBloc = api.secretariatReportGlobalByBloc;
export const secretariatReportGlobalByProfessor = api.secretariatReportGlobalByProfessor;
export const secretariatExportGlobalCsv = api.secretariatExportGlobalCsv;
export const secretariatExportGlobalPdf = api.secretariatExportGlobalPdf;
export const secretariatReportStudent = api.secretariatReportStudent;
export const secretariatReportStudentByUe = api.secretariatReportStudentByUe;
export const secretariatReportStudentByProfessor = api.secretariatReportStudentByProfessor;
export const secretariatReportStudentByBloc = api.secretariatReportStudentByBloc;
export const secretariatExportStudentCsv = api.secretariatExportStudentCsv;
export const secretariatExportStudentPdf = api.secretariatExportStudentPdf;
export const secretariatListReportsHistory = api.secretariatListReportsHistory;

export type {
  GlobalBlocStats,
  GlobalProfessorStats,
  GlobalUeStats,
  PresenceOut,
  ReportOut,
  SessionCreate,
  SessionOut,
  SessionUpdate,
  StudentBlocStatsForSecretariat,
  StudentProfessorStatsForSecretariat,
  StudentUeStatsForSecretariat,
  StudentUEOut,
  TeacherUEOut,
  UECreate,
  UEOut,
  UEUpdate,
};



