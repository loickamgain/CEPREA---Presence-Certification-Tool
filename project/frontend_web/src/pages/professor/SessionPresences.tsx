import React from "react";
import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { professorGetSessionPresences } from "../../api/professor";
import { Section } from "../../components/ui/Section";
import { DataTable } from "../../components/ui/DataTable";

export default function ProfessorSessionPresencesPage() {
  const { sessionId } = useParams();

  const { data, isLoading, error } = useQuery({
    queryKey: ["professor", "session", "presences", sessionId],
    queryFn: () => professorGetSessionPresences(sessionId as string),
    enabled: !!sessionId,
  });

  if (!sessionId) {
    return <div className="text-sm text-red-600">Session ID manquant dans l'URL.</div>;
  }

  return (
    <div className="space-y-6">
      <Section title="Présences d'une session" description={`Session: ${sessionId}`}>
        {isLoading ? <div>Chargement...</div> : null}
        {error ? <div className="text-sm text-red-600">Erreur lors du chargement.</div> : null}
        {data ? (
          <DataTable
            rows={data}
            columns={[
              { key: "student_matricule", label: "Matricule" },
              { key: "student_nom", label: "Nom" },
              { key: "student_prenom", label: "Prénom" },
              { key: "status", label: "Statut" },
              { key: "heures_comptees", label: "Heures" },
            ]}
          />
        ) : null}
      </Section>
    </div>
  );
}

