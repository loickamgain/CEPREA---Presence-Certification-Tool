import React from "react";
import { NavLink } from "react-router-dom";
import { useAuth } from "../../auth/AuthProvider";
import { PATHS } from "../../router/paths";

type NavItem = { to: string; label: string };
type NavSection = { title: string; items: NavItem[] };

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `nav-link ${isActive ? "nav-link-active" : ""}`;

export function Sidebar() {
  const { role } = useAuth();
  console.assert(!role || typeof role === "string", "[Sidebar] role invalide");

  const common: NavItem[] = [{ to: PATHS.common.profile, label: "Mon profil" }];

  // Group navigation items by role for faster scanning.
  const byRole: Record<string, NavSection[]> = {
    ETUDIANT: [
      {
        title: "Tableau de bord",
        items: [{ to: PATHS.student.root, label: "Vue d'ensemble" }],
      },
      {
        title: "Suivi",
        items: [
          { to: PATHS.student.sessions, label: "Mes sessions" },
          { to: PATHS.student.presences, label: "Mes présences" },
          { to: PATHS.student.checkin, label: "Check-in" },
        ],
      },
      {
        title: "Unités d'enseignement",
        items: [
          { to: PATHS.student.uesAvailable, label: "UE disponibles" },
          { to: PATHS.student.uesMy, label: "Mes UE" },
          { to: PATHS.student.uesEnroll, label: "Inscription UE" },
          { to: PATHS.student.justifications, label: "Justificatifs" },
          { to: PATHS.student.statsByUe, label: "Stats par UE" },
        ],
      },
      { title: "Compte", items: common },
    ],
    PROFESSEUR: [
      {
        title: "Tableau de bord",
        items: [{ to: PATHS.professor.root, label: "Vue d'ensemble" }],
      },
      {
        title: "Enseignement",
        items: [
          { to: PATHS.professor.sessions, label: "Mes sessions" },
          { to: PATHS.professor.ues, label: "Mes UE" },
          { to: PATHS.professor.uesEnroll, label: "Associer UE" },
        ],
      },
      {
        title: "Présences",
        items: [
          { to: PATHS.professor.presencesManual, label: "Présence manuelle" },
          { to: PATHS.professor.justifications, label: "Justificatifs" },
          { to: PATHS.professor.statsByUe, label: "Stats par UE" },
        ],
      },
      { title: "Compte", items: common },
    ],
    SECRETARIAT: [
      {
        title: "Tableau de bord",
        items: [{ to: PATHS.secretariat.root, label: "Vue d'ensemble" }],
      },
      {
        title: "Pilotage",
        items: [
          { to: PATHS.secretariat.ues, label: "UE (CRUD)" },
          { to: PATHS.secretariat.sessions, label: "Sessions" },
          { to: PATHS.secretariat.presences, label: "Présences" },
        ],
      },
      {
        title: "Rapports",
        items: [
          { to: PATHS.secretariat.reportsGlobal, label: "Rapport global" },
          { to: PATHS.secretariat.reportsGlobalByUe, label: "Rapport par UE" },
          { to: PATHS.secretariat.reportsGlobalByBloc, label: "Rapport par bloc" },
          { to: PATHS.secretariat.reportsStudent, label: "Rapport étudiant" },
        ],
      },
      { title: "Compte", items: common },
    ],
    ADMIN: [
      {
        title: "Tableau de bord",
        items: [{ to: PATHS.admin.root, label: "Vue d'ensemble" }],
      },
      {
        title: "Administration",
        items: [
          { to: PATHS.admin.overview, label: "Statistiques" },
          { to: PATHS.admin.users, label: "Gestion utilisateurs" },
        ],
      },
      { title: "Compte", items: common },
    ],
  };

  const sections = role ? byRole[role] ?? [{ title: "Compte", items: common }] : [{ title: "Compte", items: common }];

  return (
    <aside className="sidebar">
      <div className="surface-card sidebar-brand">
        <div className="text-xs uppercase tracking-wide text-slate-500">CEPREA</div>
        <div className="text-lg font-semibold text-primary">Tableau de bord</div>
        <div className="mt-2 text-xs text-slate-500">Certification des présences</div>
      </div>

      <div className="surface-card mt-4 p-3">
        {sections.map((section) => (
          <div className="nav-section" key={section.title}>
            <div className="nav-section-title">{section.title}</div>
            <nav className="space-y-1">
              {section.items.map((it) => (
                <NavLink key={it.to} to={it.to} className={linkClass}>
                  {it.label}
                </NavLink>
              ))}
            </nav>
          </div>
        ))}
      </div>
    </aside>
  );
}
