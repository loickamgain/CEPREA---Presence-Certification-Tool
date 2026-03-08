import { createStudentApi } from "@shared/api/endpoints/student";
import type {
  JustificationDocumentCreate,
  JustificationDocumentOut,
  PresenceOut,
  ReportOut,
  SessionCheckinRequest,
  SessionOut,
  StudentEnrollUERequest,
  StudentUEOut,
  StudentUePresenceSeries,
  StudentUeStats,
  UEOut,
  UserOut,
  UserSelfUpdate,
} from "@shared/api/endpoints/student";
import { http } from "./http";

const api = createStudentApi(http);

export const studentGetProfile = api.studentGetProfile;
export const studentUpdateProfile = api.studentUpdateProfile;
export const studentGetAvailableUEs = api.studentGetAvailableUEs;
export const studentGetMyUEs = api.studentGetMyUEs;
export const studentEnrollUE = api.studentEnrollUE;
export const studentUnenrollUE = api.studentUnenrollUE;
export const studentGetSessions = api.studentGetSessions;
export const studentGetPresences = api.studentGetPresences;
export const studentCheckin = api.studentCheckin;
export const studentGetJustifications = api.studentGetJustifications;
export const studentCreateJustification = api.studentCreateJustification;
export const studentGetStats = api.studentGetStats;
export const studentGetStatsByUE = api.studentGetStatsByUE;
export const studentGetStatsByUEPresenceSeries = api.studentGetStatsByUEPresenceSeries;

export type {
  JustificationDocumentCreate,
  JustificationDocumentOut,
  PresenceOut,
  ReportOut,
  SessionCheckinRequest,
  SessionOut,
  StudentEnrollUERequest,
  StudentUEOut,
  StudentUePresenceSeries,
  StudentUeStats,
  UEOut,
  UserOut,
  UserSelfUpdate,
};



