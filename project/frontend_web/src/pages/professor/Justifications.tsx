import React, { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  professorApproveJustification,
  professorGetJustifications,
  professorRejectJustification,
} from "../../api/professor";
import { Section } from "../../components/ui/Section";
import { DataTable } from "../../components/ui/DataTable";
import { FormField } from "../../components/ui/FormField";

export default function ProfessorJustificationsPage() {
  const [sessionId, setSessionId] = useState("");
  const [ueCode, setUeCode] = useState("");

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["professor", "justifications", sessionId, ueCode],
    queryFn: () =>
      professorGetJustifications({
        session_id: sessionId || null,
        ue_code: ueCode || null,
      }),
  });

  const approveMutation = useMutation({
    mutationFn: professorApproveJustification,
    onSuccess: () => refetch(),
  });
  const rejectMutation = useMutation({
    mutationFn: professorRejectJustification,
    onSuccess: () => refetch(),
  });

  return (
    <div className="space-y-6">
      <Section title="Justificatifs (vue professeur)" description="Filtrer par session ou UE.">
        <div className="form-stack">
          <div className="form-grid sm:grid-cols-3">
            <FormField label="Session ID (optionnel)">
              <input
                className="w-full"
                value={sessionId}
                onChange={(e) => setSessionId(e.target.value)}
              />
            </FormField>
            <FormField label="UE Code (optionnel)">
              <input
                className="w-full"
                value={ueCode}
                onChange={(e) => setUeCode(e.target.value)}
              />
            </FormField>
          </div>

          {isLoading ? <div>Chargement...</div> : null}
          {error ? <div className="text-sm text-red-600">Erreur lors du chargement.</div> : null}
          {data ? (
            <DataTable
              rows={data}
              columns={[
                { key: "id", label: "ID" },
                { key: "presence_id", label: "Présence" },
                { key: "justif_type", label: "Type" },
                { key: "intitule", label: "Intitulé" },
                {
                  key: "actions",
                  label: "Actions",
                  render: (row) => (
                    <div className="flex gap-2">
                      <button
                        className="btn btn-secondary btn-xs"
                        onClick={() => {
                          console.assert(row.id, "[ProfessorJustifications] id requis");
                          approveMutation.mutate(row.id);
                        }}
                      >
                        Approuver
                      </button>
                      <button
                        className="btn btn-secondary btn-xs"
                        onClick={() => {
                          console.assert(row.id, "[ProfessorJustifications] id requis");
                          rejectMutation.mutate(row.id);
                        }}
                      >
                        Refuser
                      </button>
                    </div>
                  ),
                },
              ]}
            />
          ) : null}
        </div>
      </Section>
    </div>
  );
}
