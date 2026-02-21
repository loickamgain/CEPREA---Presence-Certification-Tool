import React, { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { studentGetMyUEs, studentUnenrollUE } from "../../api/student";
import { Section } from "../../components/ui/Section";
import { DataTable } from "../../components/ui/DataTable";
import { Button } from "../../components/ui/Button";

export default function StudentUesMyPage() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["student", "ues", "my"],
    queryFn: studentGetMyUEs,
  });

  const [removingCode, setRemovingCode] = useState<string | null>(null);
  const unenrollMutation = useMutation({
    mutationFn: studentUnenrollUE,
    onMutate: (code) => setRemovingCode(code),
    onSettled: () => setRemovingCode(null),
    onSuccess: () => refetch(),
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
              { key: "code", label: "Code UE" },
              { key: "nom", label: "Intitulé" },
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
