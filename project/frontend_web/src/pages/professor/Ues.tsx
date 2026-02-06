import React from "react";
import { useQuery } from "@tanstack/react-query";
import { professorGetUEs } from "../../api/professor";
import { Section } from "../../components/ui/Section";
import { DataTable } from "../../components/ui/DataTable";

export default function ProfessorUesPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["professor", "ues"],
    queryFn: professorGetUEs,
  });

  return (
    <div className="space-y-6">
      <Section title="Mes UE enseignées" description="Liste des UE associées au professeur.">
        {isLoading ? <div>Chargement...</div> : null}
        {error ? <div className="text-sm text-red-600">Erreur lors du chargement.</div> : null}
        {data ? (
          <DataTable
            rows={data}
            columns={[
              { key: "code", label: "Code" },
              { key: "nom", label: "Nom" },
              { key: "bloc", label: "Bloc" },
              { key: "credits", label: "Crédits" },
            ]}
          />
        ) : null}
      </Section>
    </div>
  );
}

