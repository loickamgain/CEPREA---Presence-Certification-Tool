// src/router/routes.tsx
import React from "react";
import { Navigate, createBrowserRouter } from "react-router-dom";

import Login from "../pages/Login";
import Home from "../pages/public/Home";
import NotFound404 from "../pages/system/NotFound404";
import Forbidden403 from "../pages/system/Forbidden403";
import { RequireAuth, RequireRole } from "../auth/guard";
import { AppShellLayout } from "../layout/AppShellLayout";
import { PATHS } from "./paths";

// Common
import ProfilePage from "../pages/ProfilePage";
import InboxPage from "../pages/common/Inbox";

// Dashboards
import StudentDashboardPage from "../pages/student/Dashboard";
import ProfessorDashboardPage from "../pages/professor/Dashboard";
import SecretariatDashboardPage from "../pages/secretariat/Dashboard";

// Student pages
import StudentUesAvailablePage from "../pages/student/UesAvailable";
import StudentUesMyPage from "../pages/student/UesMy";
import StudentUeEnrollPage from "../pages/student/UeEnroll";
import StudentSessionsPage from "../pages/student/Sessions";
import StudentPresencesPage from "../pages/student/Presences";
import StudentCheckinPage from "../pages/student/Checkin";
import StudentJustificationsPage from "../pages/student/Justifications";
import StudentStatsByUePage from "../pages/student/StatsByUe";

// Professor pages
import ProfessorUesPage from "../pages/professor/Ues";
import ProfessorUeEnrollPage from "../pages/professor/UeEnroll";
import ProfessorSessionsPage from "../pages/professor/Sessions";
import ProfessorSessionCodePage from "../pages/professor/SessionCode";
import ProfessorSessionPresencesPage from "../pages/professor/SessionPresences";
import ProfessorManualPresencePage from "../pages/professor/ManualPresence";
import ProfessorPresenceUpdatePage from "../pages/professor/PresenceUpdate";
import ProfessorJustificationsPage from "../pages/professor/Justifications";
import ProfessorStatsByUePage from "../pages/professor/StatsByUe";

// Secretariat pages
import SecretariatUesPage from "../pages/secretariat/Ues";
import SecretariatUeDetailPage from "../pages/secretariat/UeDetail";
import SecretariatStudentUesPage from "../pages/secretariat/StudentUes";
import SecretariatTeacherUesPage from "../pages/secretariat/TeacherUes";
import SecretariatSessionsPage from "../pages/secretariat/Sessions";
import SecretariatSessionDetailPage from "../pages/secretariat/SessionDetail";
import SecretariatPresencesPage from "../pages/secretariat/Presences";
import SecretariatReportsPage from "../pages/secretariat/Reports";

// Admin pages
import AdminOverviewPage from "../pages/admin/Overview";
import AdminUsersPage from "../pages/admin/Users";
import AdminUserDetailPage from "../pages/admin/UserDetail";
import AdminUserEditPage from "../pages/admin/UserEdit";

function shell(content: React.ReactNode) {
  return <AppShellLayout>{content}</AppShellLayout>;
}

export const router = createBrowserRouter([
  { path: PATHS.public.home, element: <Home /> },
  { path: PATHS.public.login, element: <Login /> },
  { path: PATHS.public.register, element: <Login /> },
  { path: PATHS.public.forbidden, element: <Forbidden403 /> },

  {
    path: PATHS.common.profile,
    element: (
      <RequireAuth>
        {shell(<ProfilePage />)}
      </RequireAuth>
    ),
  },
  {
    path: PATHS.common.inbox,
    element: (
      <RequireAuth>
        {shell(<InboxPage />)}
      </RequireAuth>
    ),
  },
  { path: PATHS.common.me, element: <Navigate to={PATHS.common.profile} replace /> },

  // -------------------------
  // STUDENT
  // -------------------------
  {
    path: PATHS.student.root,
    element: (
      <RequireAuth>
        <RequireRole allowed={["ETUDIANT"]}>{shell(<StudentDashboardPage />)}</RequireRole>
      </RequireAuth>
    ),
  },
  {
    path: PATHS.student.uesAvailable,
    element: (
      <RequireAuth>
        <RequireRole allowed={["ETUDIANT"]}>{shell(<StudentUesAvailablePage />)}</RequireRole>
      </RequireAuth>
    ),
  },
  {
    path: PATHS.student.uesMy,
    element: (
      <RequireAuth>
        <RequireRole allowed={["ETUDIANT"]}>{shell(<StudentUesMyPage />)}</RequireRole>
      </RequireAuth>
    ),
  },
  {
    path: PATHS.student.uesEnroll,
    element: (
      <RequireAuth>
        <RequireRole allowed={["ETUDIANT"]}>{shell(<StudentUeEnrollPage />)}</RequireRole>
      </RequireAuth>
    ),
  },
  {
    path: PATHS.student.sessions,
    element: (
      <RequireAuth>
        <RequireRole allowed={["ETUDIANT"]}>{shell(<StudentSessionsPage />)}</RequireRole>
      </RequireAuth>
    ),
  },
  {
    path: PATHS.student.presences,
    element: (
      <RequireAuth>
        <RequireRole allowed={["ETUDIANT"]}>{shell(<StudentPresencesPage />)}</RequireRole>
      </RequireAuth>
    ),
  },
  {
    path: PATHS.student.checkin,
    element: (
      <RequireAuth>
        <RequireRole allowed={["ETUDIANT"]}>{shell(<StudentCheckinPage />)}</RequireRole>
      </RequireAuth>
    ),
  },
  {
    path: PATHS.student.justifications,
    element: (
      <RequireAuth>
        <RequireRole allowed={["ETUDIANT"]}>{shell(<StudentJustificationsPage />)}</RequireRole>
      </RequireAuth>
    ),
  },
  {
    path: PATHS.student.statsByUe,
    element: (
      <RequireAuth>
        <RequireRole allowed={["ETUDIANT"]}>{shell(<StudentStatsByUePage />)}</RequireRole>
      </RequireAuth>
    ),
  },

  // -------------------------
  // PROFESSOR
  // -------------------------
  {
    path: PATHS.professor.root,
    element: (
      <RequireAuth>
        <RequireRole allowed={["PROFESSEUR"]}>{shell(<ProfessorDashboardPage />)}</RequireRole>
      </RequireAuth>
    ),
  },
  {
    path: PATHS.professor.ues,
    element: (
      <RequireAuth>
        <RequireRole allowed={["PROFESSEUR"]}>{shell(<ProfessorUesPage />)}</RequireRole>
      </RequireAuth>
    ),
  },
  {
    path: PATHS.professor.uesEnroll,
    element: (
      <RequireAuth>
        <RequireRole allowed={["PROFESSEUR"]}>{shell(<ProfessorUeEnrollPage />)}</RequireRole>
      </RequireAuth>
    ),
  },
  {
    path: PATHS.professor.sessions,
    element: (
      <RequireAuth>
        <RequireRole allowed={["PROFESSEUR"]}>{shell(<ProfessorSessionsPage />)}</RequireRole>
      </RequireAuth>
    ),
  },
  {
    path: PATHS.professor.sessionCode,
    element: (
      <RequireAuth>
        <RequireRole allowed={["PROFESSEUR"]}>{shell(<ProfessorSessionCodePage />)}</RequireRole>
      </RequireAuth>
    ),
  },
  {
    path: PATHS.professor.sessionPresences,
    element: (
      <RequireAuth>
        <RequireRole allowed={["PROFESSEUR"]}>{shell(<ProfessorSessionPresencesPage />)}</RequireRole>
      </RequireAuth>
    ),
  },
  {
    path: PATHS.professor.presencesManual,
    element: (
      <RequireAuth>
        <RequireRole allowed={["PROFESSEUR"]}>{shell(<ProfessorManualPresencePage />)}</RequireRole>
      </RequireAuth>
    ),
  },
  {
    path: PATHS.professor.presenceUpdate,
    element: (
      <RequireAuth>
        <RequireRole allowed={["PROFESSEUR"]}>{shell(<ProfessorPresenceUpdatePage />)}</RequireRole>
      </RequireAuth>
    ),
  },
  {
    path: PATHS.professor.justifications,
    element: (
      <RequireAuth>
        <RequireRole allowed={["PROFESSEUR"]}>{shell(<ProfessorJustificationsPage />)}</RequireRole>
      </RequireAuth>
    ),
  },
  {
    path: PATHS.professor.statsByUe,
    element: (
      <RequireAuth>
        <RequireRole allowed={["PROFESSEUR"]}>{shell(<ProfessorStatsByUePage />)}</RequireRole>
      </RequireAuth>
    ),
  },

  // -------------------------
  // SECRETARIAT
  // -------------------------
  {
    path: PATHS.secretariat.root,
    element: (
      <RequireAuth>
        <RequireRole allowed={["SECRETARIAT"]}>{shell(<SecretariatDashboardPage />)}</RequireRole>
      </RequireAuth>
    ),
  },
  {
    path: PATHS.secretariat.ues,
    element: (
      <RequireAuth>
        <RequireRole allowed={["SECRETARIAT"]}>{shell(<SecretariatUesPage />)}</RequireRole>
      </RequireAuth>
    ),
  },
  {
    path: PATHS.secretariat.ueDetail,
    element: (
      <RequireAuth>
        <RequireRole allowed={["SECRETARIAT"]}>{shell(<SecretariatUeDetailPage />)}</RequireRole>
      </RequireAuth>
    ),
  },
  {
    path: PATHS.secretariat.studentUes,
    element: (
      <RequireAuth>
        <RequireRole allowed={["SECRETARIAT"]}>{shell(<SecretariatStudentUesPage />)}</RequireRole>
      </RequireAuth>
    ),
  },
  {
    path: PATHS.secretariat.teacherUes,
    element: (
      <RequireAuth>
        <RequireRole allowed={["SECRETARIAT"]}>{shell(<SecretariatTeacherUesPage />)}</RequireRole>
      </RequireAuth>
    ),
  },
  {
    path: PATHS.secretariat.sessions,
    element: (
      <RequireAuth>
        <RequireRole allowed={["SECRETARIAT"]}>{shell(<SecretariatSessionsPage />)}</RequireRole>
      </RequireAuth>
    ),
  },
  {
    path: PATHS.secretariat.sessionDetail,
    element: (
      <RequireAuth>
        <RequireRole allowed={["SECRETARIAT"]}>{shell(<SecretariatSessionDetailPage />)}</RequireRole>
      </RequireAuth>
    ),
  },
  {
    path: PATHS.secretariat.presences,
    element: (
      <RequireAuth>
        <RequireRole allowed={["SECRETARIAT"]}>{shell(<SecretariatPresencesPage />)}</RequireRole>
      </RequireAuth>
    ),
  },
  {
    path: PATHS.secretariat.reports,
    element: (
      <RequireAuth>
        <RequireRole allowed={["SECRETARIAT"]}>{shell(<SecretariatReportsPage />)}</RequireRole>
      </RequireAuth>
    ),
  },
  {
    path: PATHS.secretariat.reportsGlobal,
    element: (
      <RequireAuth>
        <RequireRole allowed={["SECRETARIAT"]}>
          <Navigate to={`${PATHS.secretariat.reports}?type=global`} replace />
        </RequireRole>
      </RequireAuth>
    ),
  },
  {
    path: PATHS.secretariat.reportsGlobalByUe,
    element: (
      <RequireAuth>
        <RequireRole allowed={["SECRETARIAT"]}>
          <Navigate to={`${PATHS.secretariat.reports}?type=global-by-ue`} replace />
        </RequireRole>
      </RequireAuth>
    ),
  },
  {
    path: PATHS.secretariat.reportsGlobalByBloc,
    element: (
      <RequireAuth>
        <RequireRole allowed={["SECRETARIAT"]}>
          <Navigate to={`${PATHS.secretariat.reports}?type=global-by-bloc`} replace />
        </RequireRole>
      </RequireAuth>
    ),
  },
  {
    path: PATHS.secretariat.reportsGlobalByProfessor,
    element: (
      <RequireAuth>
        <RequireRole allowed={["SECRETARIAT"]}>
          <Navigate to={`${PATHS.secretariat.reports}?type=global-by-professor`} replace />
        </RequireRole>
      </RequireAuth>
    ),
  },
  {
    path: PATHS.secretariat.reportsGlobalExportCsv,
    element: (
      <RequireAuth>
        <RequireRole allowed={["SECRETARIAT"]}>
          <Navigate to={`${PATHS.secretariat.reports}?type=global-export-csv`} replace />
        </RequireRole>
      </RequireAuth>
    ),
  },
  {
    path: PATHS.secretariat.reportsStudent,
    element: (
      <RequireAuth>
        <RequireRole allowed={["SECRETARIAT"]}>
          <Navigate to={`${PATHS.secretariat.reports}?type=student`} replace />
        </RequireRole>
      </RequireAuth>
    ),
  },
  {
    path: PATHS.secretariat.reportsStudentByUe,
    element: (
      <RequireAuth>
        <RequireRole allowed={["SECRETARIAT"]}>
          <Navigate to={`${PATHS.secretariat.reports}?type=student-by-ue`} replace />
        </RequireRole>
      </RequireAuth>
    ),
  },
  {
    path: PATHS.secretariat.reportsStudentByProfessor,
    element: (
      <RequireAuth>
        <RequireRole allowed={["SECRETARIAT"]}>
          <Navigate to={`${PATHS.secretariat.reports}?type=student-by-professor`} replace />
        </RequireRole>
      </RequireAuth>
    ),
  },
  {
    path: PATHS.secretariat.reportsStudentByBloc,
    element: (
      <RequireAuth>
        <RequireRole allowed={["SECRETARIAT"]}>
          <Navigate to={`${PATHS.secretariat.reports}?type=student-by-bloc`} replace />
        </RequireRole>
      </RequireAuth>
    ),
  },

  // -------------------------
  // ADMIN
  // -------------------------
  {
    path: PATHS.admin.root,
    element: (
      <RequireAuth>
        <RequireRole allowed={["ADMIN"]}>
          <Navigate to={PATHS.admin.overview} replace />
        </RequireRole>
      </RequireAuth>
    ),
  },
  {
    path: PATHS.admin.overview,
    element: (
      <RequireAuth>
        <RequireRole allowed={["ADMIN"]}>{shell(<AdminOverviewPage />)}</RequireRole>
      </RequireAuth>
    ),
  },
  {
    path: PATHS.admin.users,
    element: (
      <RequireAuth>
        <RequireRole allowed={["ADMIN"]}>{shell(<AdminUsersPage />)}</RequireRole>
      </RequireAuth>
    ),
  },
  {
    path: PATHS.admin.userDetail,
    element: (
      <RequireAuth>
        <RequireRole allowed={["ADMIN"]}>{shell(<AdminUserDetailPage />)}</RequireRole>
      </RequireAuth>
    ),
  },
  {
    path: PATHS.admin.userEdit,
    element: (
      <RequireAuth>
        <RequireRole allowed={["ADMIN"]}>{shell(<AdminUserEditPage />)}</RequireRole>
      </RequireAuth>
    ),
  },

  { path: "*", element: <NotFound404 /> },
]);
