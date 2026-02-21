import React, { useMemo } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, CalendarCheck, ClipboardList } from "lucide-react";
import { professorGetSessions, professorGetUEs } from "../../api/professor";
import { EmptyState } from "../../components/ui/EmptyState";
import { PageHeader } from "../../components/ui/PageHeader";
import { Section } from "../../components/ui/Section";
import { PATHS } from "../../router/paths";

export default function ProfessorDashboardPage() {
  const sessionsQuery = useQuery({
    queryKey: ["professor", "dashboard", "sessions"],
    queryFn: () => professorGetSessions(),
  });
  const uesQuery = useQuery({
    queryKey: ["professor", "dashboard", "ues"],
    queryFn: () => professorGetUEs(),
  });

  const nextSessions = useMemo(() => {
    const data = sessionsQuery.data ?? [];
    return [...data]
      .sort((a, b) => new Date(a.jour).getTime() - new Date(b.jour).getTime())
      .slice(0, 3);
  }, [sessionsQuery.data]);

  return (
    <div className="space-y-8">
      <PageHeader
        kicker="CEPREA - Professeur"
        title="Tableau de bord"
        subtitle="Vue synthétique des UE et des sessions à venir."
        actions={(
          <Link to={PATHS.professor.sessions} className="btn btn-primary">
            Voir mes sessions
          </Link>
        )}
      />

      <Section title="Indicateurs" description="UE enseignées et sessions planifiées.">
        {sessionsQuery.isLoading || uesQuery.isLoading ? (
          <div className="text-sm text-slate-500">Chargement...</div>
        ) : null}
        {sessionsQuery.isError || uesQuery.isError ? (
          <div className="text-sm text-red-600">Erreur lors du chargement des données.</div>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <StatCard label="UE suivies" value={uesQuery.data?.length ?? 0} icon={<BookOpen size={18} />} />
          <StatCard label="Sessions planifiées" value={sessionsQuery.data?.length ?? 0} icon={<CalendarCheck size={18} />} />
          {/* TODO: brancher l'API des présences à valider côté professeur */}
          <StatCard label="Présences à valider" value={0} icon={<ClipboardList size={18} />} />
        </div>
      </Section>

      <Section title="Prochaines sessions" description="Sessions à venir pour vos UE.">
        {sessionsQuery.isLoading ? <div className="text-sm text-slate-500">Chargement...</div> : null}
        {sessionsQuery.isError ? <div className="text-sm text-red-600">Erreur lors du chargement.</div> : null}
        {nextSessions.length === 0 ? (
          <EmptyState title="Aucune session" description="Aucune session à venir pour l'instant." />
        ) : (
          <div className="grid gap-3">
            {nextSessions.map((session) => (
              <div key={session.id} className="surface-soft p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-slate-900">{session.ue_code}</div>
                  <div className="text-xs text-slate-500">
                    {session.jour} • {session.start_time} - {session.end_time}
                  </div>
                </div>
                <span className="badge badge-neutral">{session.session_type}</span>
              </div>
            ))}
          </div>
        )}
      </Section>

      <Section title="Accès rapide" description="Actions clés pour vos cours et présences.">
        <div className="grid gap-4 md:grid-cols-3">
          <QuickLink to={PATHS.professor.ues} label="Mes UE" icon={<BookOpen size={18} />} />
          <QuickLink to={PATHS.professor.sessions} label="Mes sessions" icon={<CalendarCheck size={18} />} />
          <QuickLink to={PATHS.professor.justifications} label="Justificatifs" icon={<ClipboardList size={18} />} />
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
