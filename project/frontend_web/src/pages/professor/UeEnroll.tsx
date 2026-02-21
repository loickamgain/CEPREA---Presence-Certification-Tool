import React, { useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { professorEnrollUE, professorGetAllUEs, professorGetUEs } from "../../api/professor";
import { Section } from "../../components/ui/Section";
import { DataTable } from "../../components/ui/DataTable";
import { FormField } from "../../components/ui/FormField";
import { Button } from "../../components/ui/Button";

export default function ProfessorUeEnrollPage() {
  const { data: allUes, isLoading, error, refetch } = useQuery({
    queryKey: ["professor", "ues", "all"],
    queryFn: professorGetAllUEs,
  });

  const { data: myUes, refetch: refetchMy } = useQuery({
    queryKey: ["professor", "ues", "my"],
    queryFn: professorGetUEs,
  });

  const enrolledCodes = useMemo(
    () => new Set((myUes ?? []).map((ue) => ue.code)),
    [myUes]
  );

  const [assigningCode, setAssigningCode] = useState<string | null>(null);
  const enrollMutation = useMutation({
    mutationFn: professorEnrollUE,
    onMutate: (payload) => setAssigningCode(payload.ue_code),
    onSettled: () => setAssigningCode(null),
    onSuccess: () => {
      refetch();
      refetchMy();
    },
  });

  const [ueCode, setUeCode] = useState("");

  const handleQuickEnroll = () => {
    console.assert(ueCode.trim().length > 0, "[ProfessorUeEnroll] ueCode requis");
    enrollMutation.mutate({ ue_code: ueCode });
  };

  return (
    <div className="space-y-6">
      <Section title="Les UE" description="Liste complète des UE disponibles pour association.">
        {isLoading ? <div>Chargement...</div> : null}
        {error ? <div className="text-sm text-red-600">Erreur lors du chargement.</div> : null}
        {allUes ? (
          <DataTable
            rows={allUes}
            pageSize={10}
            columns={[
              { key: "code", label: "Code" },
              { key: "nom", label: "Nom" },
              { key: "bloc", label: "Bloc" },
              { key: "credits", label: "Crédits" },
              {
                key: "actions",
                label: "Actions",
                className: "text-right",
                render: (row) => {
                  const code = String(row.code ?? "");
                  const isAssigned = enrolledCodes.has(code);
                  const isBusy = enrollMutation.isPending && assigningCode === code;
                  return (
                    <Button
                      variant={isAssigned ? "secondary" : "primary"}
                      size="xs"
                      onClick={() => {
                        console.assert(code.trim().length > 0, "[ProfessorUeEnroll] code requis");
                        enrollMutation.mutate({ ue_code: code });
                      }}
                      disabled={isAssigned || isBusy}
                    >
                      {isAssigned ? "Déjà assigné" : isBusy ? "Assignation..." : "S'assigner"}
                    </Button>
                  );
                },
              },
            ]}
          />
        ) : null}
      </Section>

      <Section title="Assignation rapide" description="Associer rapidement une UE par code.">
        <div className="grid gap-4 sm:grid-cols-3">
          <FormField label="Code UE">
            <input
              className="w-full"
              value={ueCode}
              onChange={(e) => setUeCode(e.target.value)}
              placeholder="ex: IHDCB132"
            />
          </FormField>
          <div className="flex items-end">
            <button
              className="btn btn-primary w-full"
              onClick={handleQuickEnroll}
              disabled={enrollMutation.isPending}
            >
              {enrollMutation.isPending ? "Assignation..." : "S'assigner"}
            </button>
          </div>
          <div className="flex items-end text-sm text-slate-600">
            {enrollMutation.isSuccess ? "Assignation enregistrée." : null}
            {enrollMutation.isError ? "Erreur lors de l'assignation." : null}
          </div>
        </div>
      </Section>
    </div>
  );
}
