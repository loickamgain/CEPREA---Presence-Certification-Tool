import React, { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { studentCreateJustification, studentGetJustifications } from "../../api/student";
import { Section } from "../../components/ui/Section";
import { DataTable } from "../../components/ui/DataTable";
import { FormField } from "../../components/ui/FormField";

const JUSTIF_TYPES = ["MEDICAL", "TRAIN_DELAY", "OTHER"];

export default function StudentJustificationsPage() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["student", "justifications"],
    queryFn: studentGetJustifications,
  });

  const [presenceId, setPresenceId] = useState("");
  const [justifType, setJustifType] = useState("MEDICAL");
  const [fichierRef, setFichierRef] = useState("");
  const [intitule, setIntitule] = useState("");

  const createMutation = useMutation({
    mutationFn: studentCreateJustification,
    onSuccess: () => refetch(),
  });

  const handleCreate = () => {
    console.assert(presenceId.trim().length > 0, "[StudentJustifications] presenceId requis");
    console.assert(intitule.trim().length > 0, "[StudentJustifications] intitule requis");

    createMutation.mutate({
      presence_id: presenceId,
      justif_type: justifType,
      fichier_ref: fichierRef,
      intitule,
    });
  };

  return (
    <div className="space-y-6">
      <Section title="Mes justificatifs" description="Historique des justificatifs déposés.">
        {isLoading ? <div>Chargement...</div> : null}
        {error ? <div className="text-sm text-red-600">Erreur lors du chargement.</div> : null}
        {data ? (
          <DataTable
            rows={data}
            columns={[
              { key: "presence_id", label: "Présence" },
              { key: "justif_type", label: "Type" },
              { key: "intitule", label: "Intitulé" },
              { key: "date_depot", label: "Date dépôt" },
            ]}
          />
        ) : null}
      </Section>

      <Section title="Déposer un justificatif">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Presence ID">
            <input
              className="w-full"
              value={presenceId}
              onChange={(e) => setPresenceId(e.target.value)}
            />
          </FormField>
          <FormField label="Type">
            <select
              className="w-full"
              value={justifType}
              onChange={(e) => setJustifType(e.target.value)}
            >
              {JUSTIF_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </FormField>
          <FormField label="Référence fichier">
            <input
              className="w-full"
              value={fichierRef}
              onChange={(e) => setFichierRef(e.target.value)}
              placeholder="URL ou nom de fichier"
            />
          </FormField>
          <FormField label="Intitulé">
            <input
              className="w-full"
              value={intitule}
              onChange={(e) => setIntitule(e.target.value)}
            />
          </FormField>
        </div>
        <div className="mt-4 flex items-center gap-3">
          <button
            className="btn btn-primary"
            onClick={handleCreate}
            disabled={createMutation.isPending}
          >
            {createMutation.isPending ? "Envoi..." : "Déposer"}
          </button>
          <span className="text-sm text-slate-600">
            {createMutation.isSuccess ? "Justificatif enregistré." : null}
            {createMutation.isError ? "Erreur lors de l'envoi." : null}
          </span>
        </div>
      </Section>
    </div>
  );
}
