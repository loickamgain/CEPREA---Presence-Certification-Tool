// src/router/paths.ts

/**
 * Constantes de routes FRONT.
 * Objectif: éviter les "strings magiques" et garantir la cohérence.
 *
 * Ce fichier concerne les chemins du front (React Router),
 * pas les endpoints API (FastAPI).
 */
export const PATHS = {
  public: {
    home: "/",
    login: "/login",
    register: "/register",
    forbidden: "/forbidden",
  },

  common: {
    profile: "/profil",
    me: "/me",
    inbox: "/boite-reception",
  },

  student: {
    root: "/student",
    // Aligné sur les besoins métier du router étudiant: UE, sessions, présences, check-in, justificatifs, stats
    uesAvailable: "/student/ues/available",
    uesMy: "/student/ues/my",
    uesEnroll: "/student/ues/enroll",

    sessions: "/student/sessions",
    presences: "/student/sessions/presences",
    checkin: "/student/presences/checkin",

    justifications: "/student/justifications",
    statsByUe: "/student/stats/by-ue",
  },

  professor: {
    root: "/professor",
    ues: "/professor/ues",
    uesEnroll: "/professor/ues/enroll",

    sessions: "/professor/sessions",
    sessionCode: "/professor/sessions/:sessionId/session-code",

    // présence (liste session + create manual + update)
    sessionPresences: "/professor/sessions/:sessionId/presences",
    presencesManual: "/professor/presences/manual",
    presenceUpdate: "/professor/presences/:presenceId",

    justifications: "/professor/justifications",
    statsByUe: "/professor/stats/by-ue",
  },

  secretariat: {
    root: "/secretariat",

    // UEs CRUD
    ues: "/secretariat/ues",
    ueDetail: "/secretariat/ues/:ueCode",

    // affectations
    studentUes: "/secretariat/student-ues",
    teacherUes: "/secretariat/teacher-ues",

    // sessions
    sessions: "/secretariat/sessions",
    sessionDetail: "/secretariat/sessions/:sessionId",

    // présences (consultation globale filtrable)
    presences: "/secretariat/presences",

    // rapports
    reports: "/secretariat/reports",
    reportsGlobal: "/secretariat/reports/global",
    reportsGlobalByUe: "/secretariat/reports/global/by-ue",
    reportsGlobalByBloc: "/secretariat/reports/global/by-bloc",
    reportsGlobalByProfessor: "/secretariat/reports/global/by-professor",
    reportsGlobalExportCsv: "/secretariat/reports/global/export/csv",

    reportsStudent: "/secretariat/reports/student",
    reportsStudentByUe: "/secretariat/reports/student/by-ue",
    reportsStudentByProfessor: "/secretariat/reports/student/by-professor",
    reportsStudentByBloc: "/secretariat/reports/student/by-bloc",
  },

  admin: {
    root: "/admin",
    overview: "/admin/overview",

    users: "/admin/users",
    userDetail: "/admin/users/:matricule",
    userEdit: "/admin/users/:matricule/edit",

    userActivate: "/admin/users/:matricule/activate",
    userSuspend: "/admin/users/:matricule/suspend",
    userRefuse: "/admin/users/:matricule/refuse",
  },
} as const;

/**
 * Petit helper optionnel: vérifie à l'exécution qu'un string ressemble à un path.
 * (Ce n'est pas une sécurité parfaite, mais ça évite des null/undefined)
 */
export function assertPath(p: string): asserts p is string {
  console.assert(typeof p === "string" && p.startsWith("/"), `Path invalide: ${String(p)}`);
}
