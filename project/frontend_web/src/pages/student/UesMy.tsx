import React from "react";
import { useQuery } from "@tanstack/react-query";
import { studentGetMyUEs } from "../../api/student";
import { Section } from "../../components/ui/Section";
import { DataTable } from "../../components/ui/DataTable";

export default function StudentUesMyPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["student", "ues", "my"],
    queryFn: studentGetMyUEs,
  });

  return (
    <div className="space-y-6">
      <Section title="Mes UE" description="UE auxquelles l'étudiant est inscrit.">
        {isLoading ? <div>Chargement...</div> : null}
        {error ? <div className="text-sm text-red-600">Erreur lors du chargement.</div> : null}
        {data ? (
          <DataTable
            rows={data}
            columns={[
              { key: "ue_code", label: "Code UE" },
              { key: "user_matricule", label: "Matricule" },
            ]}
          />
        ) : null}
      </Section>
    </div>
  );
}

