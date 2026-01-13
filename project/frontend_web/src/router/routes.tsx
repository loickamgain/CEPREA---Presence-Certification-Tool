import React from "react";
import { createBrowserRouter } from "react-router-dom";
import Login from "../pages/Login";
import { RequireAuth, RequireRole } from "../auth/guard";
import { AppShell } from "../components/layout/AppShell";

function Forbidden() { return <div className="p-6">Accès refusé.</div>; }
function NotFound() { return <div className="p-6">Page introuvable.</div>; }
function Profile() { return <AppShell><div className="rounded-2xl border bg-white p-6">Profil</div></AppShell>; }

// Exemples de pages (à compléter en branchant l’API)
function StudentSessions() { return <AppShell><div className="rounded-2xl border bg-white p-6">Sessions étudiant</div></AppShell>; }
function ProfessorSessions() { return <AppShell><div className="rounded-2xl border bg-white p-6">Sessions professeur</div></AppShell>; }

export const router = createBrowserRouter([
  { path: "/login", element: <Login /> },
  { path: "/forbidden", element: <Forbidden /> },

  {
    path: "/me",
    element: (
      <RequireAuth>
        <Profile />
      </RequireAuth>
    ),
  },

  {
    path: "/student/sessions",
    element: (
      <RequireAuth>
        <RequireRole allowed={["ETUDIANT"]}>
          <StudentSessions />
        </RequireRole>
      </RequireAuth>
    ),
  },

  {
    path: "/professor/sessions",
    element: (
      <RequireAuth>
        <RequireRole allowed={["PROFESSEUR"]}>
          <ProfessorSessions />
        </RequireRole>
      </RequireAuth>
    ),
  },

  { path: "*", element: <NotFound /> },
]);
