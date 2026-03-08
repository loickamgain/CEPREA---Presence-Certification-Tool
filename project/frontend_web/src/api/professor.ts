import { createProfessorApi } from "@shared/api/endpoints/professor";
import type {
  ManualPresenceCreate,
  PresenceOut,
  PresenceUpdate,
  ProfessorEnrollUERequest,
  ProfessorEnrollUEResponse,
  ProfessorJustificationOut,
  ProfessorUePresenceSeries,
  ProfessorUeStats,
  SessionCodeOut,
  SessionCodeWithDisplay,
  SessionOut,
  SessionPresenceStudent,
  UEOut,
  UserOut,
  UserSelfUpdate,
} from "@shared/api/endpoints/professor";
import { http } from "./http";

const api = createProfessorApi(http);

export const professorGetProfile = api.professorGetProfile;
export const professorUpdateProfile = api.professorUpdateProfile;
export const professorGetUEs = api.professorGetUEs;
export const professorGetAllUEs = api.professorGetAllUEs;
export const professorEnrollUE = api.professorEnrollUE;
export const professorUnenrollUE = api.professorUnenrollUE;
export const professorGetSessions = api.professorGetSessions;
export const professorGenerateSessionCode = api.professorGenerateSessionCode;
export const professorRevokeSessionCode = api.professorRevokeSessionCode;
export const professorGetSessionPresences = api.professorGetSessionPresences;
export const professorMarkManualPresence = api.professorMarkManualPresence;
export const professorUpdatePresence = api.professorUpdatePresence;
export const professorGetJustifications = api.professorGetJustifications;
export const professorApproveJustification = api.professorApproveJustification;
export const professorRejectJustification = api.professorRejectJustification;
export const professorGetStatsByUE = api.professorGetStatsByUE;
export const professorGetStatsByUEPresenceSeries = api.professorGetStatsByUEPresenceSeries;

export type {
  ManualPresenceCreate,
  PresenceOut,
  PresenceUpdate,
  ProfessorEnrollUERequest,
  ProfessorEnrollUEResponse,
  ProfessorJustificationOut,
  ProfessorUePresenceSeries,
  ProfessorUeStats,
  SessionCodeOut,
  SessionCodeWithDisplay,
  SessionOut,
  SessionPresenceStudent,
  UEOut,
  UserOut,
  UserSelfUpdate,
};



