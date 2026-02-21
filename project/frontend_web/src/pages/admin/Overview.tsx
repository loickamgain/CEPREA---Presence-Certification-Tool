import React from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  BookOpen,
  FileText,
  GraduationCap,
  Settings,
  User,
  Users,
} from "lucide-react";
import { adminGetOverview } from "../../api/admin";
import { useAuth } from "../../auth/AuthProvider";
import { PATHS } from "../../router/paths";
import { PageHeader } from "../../components/ui/PageHeader";
import { Section } from "../../components/ui/Section";

const formatNumber = (value?: number) =>
  typeof value === "number" ? value.toLocaleString("fr-BE") : "--";

export default function AdminOverviewPage() {
  const { user } = useAuth();
  const displayName = [user?.prenom, user?.nom].filter(Boolean).join(" ") || "Administrateur";

  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "overview"],
    queryFn: adminGetOverview,
  });

  const stats = [
    {
      label: "Utilisateurs",
      value: formatNumber(data?.total_users),
      icon: Users,
      meta: "Total comptes",
    },
    {
      label: "Étudiants actifs",
      value: formatNumber(data?.users_by_role?.ETUDIANT),
      icon: GraduationCap,
      meta: data?.users_by_status?.ACTIVE
        ? `Actifs (tous rôles): ${formatNumber(data.users_by_status.ACTIVE)}`
        : "Statuts indisponibles",
    },
    {
      label: "Professeurs",
      value: formatNumber(data?.users_by_role?.PROFESSEUR),
      icon: User,
      meta: "Enseignants référents",
    },
    {
      label: "Rapports générés",
      value: formatNumber(data?.total_reports),
      icon: FileText,
      meta: "Exports et synthèses",
    },
    {
      label: "Sessions actives",
      value: formatNumber(data?.total_sessions),
      icon: Activity,
      meta: "Sessions planifiées",
    },
  ];

  const navCards = [
    {
      title: "Gestion utilisateurs",
      description: "Créer, activer et organiser les comptes des rôles.",
      icon: Users,
      to: PATHS.admin.users,
    },
    {
      title: "Gestion cours",
      description: "Organisation des UE, groupes et sessions (bientôt).",
      icon: BookOpen,
      disabled: true,
    },
    {
      title: "Rapports",
      description: "Piloter les rapports et exports disponibles (bientôt).",
      icon: FileText,
      disabled: true,
    },
    {
      title: "Paramètres",
      description: "Réglages globaux et sécurité (bientôt).",
      icon: Settings,
      disabled: true,
    },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        kicker="CEPREA - Administration"
        title="Tableau de bord"
        subtitle={`Bienvenue, ${displayName}. Voici les indicateurs clés de la plateforme.`}
        actions={(
          <Link to={PATHS.admin.users} className="btn btn-primary">
            Gestion utilisateurs
          </Link>
        )}
      />

      <Section title="Indicateurs clés" description="Suivi global des utilisateurs, sessions et rapports.">
        {isLoading ? <div className="text-sm text-slate-500">Chargement...</div> : null}
        {error ? <div className="text-sm text-red-600">Erreur lors du chargement.</div> : null}
        {data ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {stats.map((stat) => {
              const Icon = stat.icon;
              return (
                <div key={stat.label} className="surface-card stat-card">
                  <div className="stat-card-icon">
                    <Icon size={18} />
                  </div>
                  <div className="stat-card-label">{stat.label}</div>
                  <div className="stat-card-value">{stat.value}</div>
                  <div className="stat-card-meta">{stat.meta}</div>
                </div>
              );
            })}
          </div>
        ) : null}
      </Section>

      <Section title="Accès rapide" description="Navigation directe vers les principaux outils admin.">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {navCards.map((card) => {
            const Icon = card.icon;
            const content = (
              <>
                <div className="flex items-center gap-3">
                  <div className="stat-card-icon">
                    <Icon size={18} />
                  </div>
                  <div className="text-sm font-semibold text-slate-900">{card.title}</div>
                </div>
                <div className="text-sm text-slate-600">{card.description}</div>
              </>
            );

            if (card.disabled) {
              return (
                <div key={card.title} className="nav-card nav-card-disabled">
                  {content}
                </div>
              );
            }

            return (
              <Link key={card.title} to={card.to ?? "#"} className="nav-card">
                {content}
              </Link>
            );
          })}
        </div>
      </Section>
    </div>
  );
}
