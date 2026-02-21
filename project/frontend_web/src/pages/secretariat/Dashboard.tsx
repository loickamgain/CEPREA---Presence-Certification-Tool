import React from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, CalendarClock, FileText, Users } from "lucide-react";
import { secretariatListSessions, secretariatListUes } from "../../api/secretariat";
import { PageHeader } from "../../components/ui/PageHeader";
import { Section } from "../../components/ui/Section";
import { PATHS } from "../../router/paths";

export default function SecretariatDashboardPage() {
  const uesQuery = useQuery({
    queryKey: ["secretariat", "dashboard", "ues"],
    queryFn: () => secretariatListUes(),
  });
  const sessionsQuery = useQuery({
    queryKey: ["secretariat", "dashboard", "sessions"],
    queryFn: () => secretariatListSessions(),
  });

  return (
    <div className="space-y-8">
      <PageHeader
        kicker="CEPREA - Secrétariat"
        title="Tableau de bord"
        subtitle="Pilotage des UE, sessions et rapports de présence."
        actions={(
          <Link to={PATHS.secretariat.ues} className="btn btn-primary">
            Gérer les UE
          </Link>
        )}
      />

      <Section title="Indicateurs" description="Vue synthétique des éléments clés.">
        {uesQuery.isLoading || sessionsQuery.isLoading ? (
          <div className="text-sm text-slate-500">Chargement...</div>
        ) : null}
        {uesQuery.isError || sessionsQuery.isError ? (
          <div className="text-sm text-red-600">Erreur lors du chargement des données.</div>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="UE enregistrées" value={uesQuery.data?.length ?? 0} icon={<BookOpen size={18} />} />
          <StatCard label="Sessions" value={sessionsQuery.data?.length ?? 0} icon={<CalendarClock size={18} />} />
          {/* TODO: brancher l'API de consultation des présences côté secrétariat */}
          <StatCard label="Présences" value={0} icon={<Users size={18} />} />
          {/* TODO: brancher l'API des rapports globaux */}
          <StatCard label="Rapports" value={0} icon={<FileText size={18} />} />
        </div>
      </Section>

      <Section title="Accès rapide" description="Raccourcis vers les modules clés.">
        <div className="grid gap-4 md:grid-cols-3">
          <QuickLink to={PATHS.secretariat.ues} label="UE" icon={<BookOpen size={18} />} />
          <QuickLink to={PATHS.secretariat.sessions} label="Sessions" icon={<CalendarClock size={18} />} />
          <QuickLink to={PATHS.secretariat.reportsGlobal} label="Rapports" icon={<FileText size={18} />} />
        </div>
      </Section>
    </div>
  );
}

function StatCard({ label, value, icon }: { label: string; value: number; icon: React.ReactNode }) {
  return (
    <div className="surface-card stat-card">
      <div className="stat-card-icon">{icon}</div>
      <div className="stat-card-label">{label}</div>
      <div className="stat-card-value">{value}</div>
      <div className="stat-card-meta">Mise à jour instantanée</div>
    </div>
  );
}

function QuickLink({ to, label, icon }: { to: string; label: string; icon: React.ReactNode }) {
  return (
    <Link to={to} className="nav-card">
      <div className="flex items-center gap-3">
        <div className="stat-card-icon">{icon}</div>
        <div className="text-sm font-semibold text-slate-900">{label}</div>
      </div>
      <div className="text-sm text-slate-600">Accéder à la section</div>
    </Link>
  );
}
