import React, { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { professorGetUEs, professorUnenrollUE } from "../../api/professor";
import { Section } from "../../components/ui/Section";
import { DataTable } from "../../components/ui/DataTable";
import { Button } from "../../components/ui/Button";

export default function ProfessorUesPage() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["professor", "ues"],
    queryFn: professorGetUEs,
  });

  const [removingCode, setRemovingCode] = useState<string | null>(null);
  const unenrollMutation = useMutation({
    mutationFn: professorUnenrollUE,
    onMutate: (code) => setRemovingCode(code),
    onSettled: () => setRemovingCode(null),
    onSuccess: () => refetch(),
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
              {
                key: "actions",
                label: "",
                className: "text-right",
                render: (row) => (
                  <Button
                    variant="danger"
                    size="xs"
                    onClick={() => unenrollMutation.mutate(row.code)}
                    disabled={unenrollMutation.isPending && removingCode === row.code}
                  >
                    Se désinscrire
                  </Button>
                ),
              },
            ]}
          />
        ) : null}
        {unenrollMutation.isError ? (
          <div className="text-sm text-red-600">Erreur lors de la désinscription.</div>
        ) : null}
      </Section>
    </div>
  );
}
