import React, { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { studentEnrollUE, studentGetAvailableUEs } from "../../api/student";
import { Section } from "../../components/ui/Section";
import { DataTable } from "../../components/ui/DataTable";
import { FormField } from "../../components/ui/FormField";

export default function StudentUesAvailablePage() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["student", "ues", "available"],
    queryFn: studentGetAvailableUEs,
  });

  const enrollMutation = useMutation({
    mutationFn: studentEnrollUE,
    onSuccess: () => refetch(),
  });

  const [code, setCode] = useState("");

  const handleQuickEnroll = () => {
    console.assert(code.trim().length > 0, "[StudentUesAvailable] code requis");
    enrollMutation.mutate({ ue_code: code });
  };

  return (
    <div className="space-y-6">
      <Section title="UE disponibles" description="UE non encore suivies par l'étudiant courant.">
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
                label: "Actions",
                render: (row) => (
                  <button
                    className="btn btn-secondary btn-xs"
                    onClick={() => {
                      console.assert(
                        typeof row.code === "string" && row.code.trim().length > 0,
                        "[StudentUesAvailable] code requis"
                      );
                      enrollMutation.mutate({ ue_code: row.code });
                    }}
                  >
                    S'inscrire
                  </button>
                ),
              },
            ]}
          />
        ) : null}
      </Section>

      <Section title="Inscription rapide" description="Inscrire l'étudiant à une UE par code.">
        <div className="grid gap-4 sm:grid-cols-3">
          <FormField label="Code UE">
            <input
              className="w-full"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="ex: IHDCB132"
            />
          </FormField>
          <div className="flex items-end">
            <button
              className="btn btn-primary w-full"
              onClick={handleQuickEnroll}
              disabled={enrollMutation.isPending}
            >
              {enrollMutation.isPending ? "Inscription..." : "S'inscrire"}
            </button>
          </div>
          <div className="flex items-end text-sm text-slate-600">
            {enrollMutation.isSuccess ? "Inscription enregistrée." : null}
            {enrollMutation.isError ? "Erreur lors de l'inscription." : null}
          </div>
        </div>
      </Section>
    </div>
  );
}
