import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { BookOpen, CheckCircle2, ClipboardCheck } from "lucide-react";
import { studentCheckin, studentGetMyUEs, studentGetPresences } from "../../api/student";
import { PATHS } from "../../router/paths";
import { Button } from "../../components/ui/Button";
import { DataTable } from "../../components/ui/DataTable";
import { EmptyState } from "../../components/ui/EmptyState";
import { Input } from "../../components/ui/Input";

export default function StudentSessionsPage() {
  const [sessionCodeId, setSessionCodeId] = useState("");
  const checkinMutation = useMutation({ mutationFn: studentCheckin });

  const { data: myUes, isLoading: isLoadingUes } = useQuery({
    queryKey: ["student", "ues", "my"],
    queryFn: studentGetMyUEs,
  });

  const { data: presences } = useQuery({
    queryKey: ["student", "presences", "all"],
    queryFn: () => studentGetPresences(),
  });

  const totalCourses = myUes?.length ?? 0;
  const totalPresences = presences?.length ?? 0;

  const handleCheckin = () => {
    console.assert(sessionCodeId.trim().length > 0, "[StudentDashboard] sessionCodeId requis");
    checkinMutation.mutate({ session_code_id: sessionCodeId });
  };

  return (
    <div className="space-y-8">
      <div className="grid gap-6 lg:grid-cols-[2fr,1fr]">
        <div className="surface-card p-6">
          <div className="text-base font-semibold">Marquer ma présence</div>
          <div className="text-sm text-slate-600">Entrez le code fourni par votre professeur</div>
          <div className="mt-5 flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[220px]">
              <div className="text-xs font-semibold text-slate-500">Code de présence</div>
              <Input
                value={sessionCodeId}
                onChange={(event) => setSessionCodeId(event.target.value)}
                placeholder="XXXXXX"
              />
            </div>
            <Button
              variant="primary"
              onClick={handleCheckin}
              disabled={checkinMutation.isPending}
            >
              <ClipboardCheck size={16} />
              {checkinMutation.isPending ? "Validation..." : "Valider"}
            </Button>
          </div>
          <div className="mt-3 text-sm text-slate-600">
            {checkinMutation.isSuccess ? "Présence enregistrée." : null}
            {checkinMutation.isError ? "Erreur lors de la validation." : null}
          </div>
        </div>

        <div className="surface-card p-6">
          <div className="text-base font-semibold">Statistiques</div>
          <div className="mt-4 space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-slate-600">
                <BookOpen size={16} />
                Cours suivis
              </div>
              <span className="rounded-xl bg-slate-100 px-3 py-1 text-sm font-semibold text-slate-800">
                {totalCourses}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-slate-600">
                <CheckCircle2 size={16} />
                Présences totales
              </div>
              <span className="rounded-xl bg-emerald-50 px-3 py-1 text-sm font-semibold text-emerald-700">
                {totalPresences}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-base font-semibold">Mes cours</div>
        <Link to={PATHS.student.uesAvailable} className="btn btn-primary btn-sm">
          + S'inscrire à un cours
        </Link>
      </div>

      <div className="surface-card p-6">
        {isLoadingUes ? <div className="text-sm text-slate-500">Chargement...</div> : null}
        {myUes && myUes.length > 0 ? (
          <DataTable
            rows={myUes}
            columns={[
              { key: "ue_code", label: "Code UE" },
              { key: "user_matricule", label: "Matricule" },
            ]}
            empty="Aucun cours trouvé."
          />
        ) : null}

        {myUes && myUes.length === 0 && !isLoadingUes ? (
          <EmptyState
            title="Aucun cours"
            description="Vous n'êtes inscrit à aucun cours pour le moment."
            icon={<BookOpen size={22} />}
          />
        ) : null}
      </div>
    </div>
  );
}
