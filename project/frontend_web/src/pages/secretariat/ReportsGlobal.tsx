import React, { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { secretariatReportGlobal } from "../../api/secretariat";
import { Section } from "../../components/ui/Section";
import { DataTable } from "../../components/ui/DataTable";
import { FormField } from "../../components/ui/FormField";

export default function SecretariatReportsGlobalPage() {
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [heureMin, setHeureMin] = useState("");
  const [heureMax, setHeureMax] = useState("");

  const mutation = useMutation({ mutationFn: secretariatReportGlobal });

  const handleGenerate = () => {
    // Allow empty fields (backend treats them as optional filters).
    mutation.mutate({ start, end, heure_min: heureMin || null, heure_max: heureMax || null });
  };

  return (
    <div className="space-y-6">
      <Section title="Rapport global" description="Synthèse globale des présences.">
        <div className="grid gap-4 sm:grid-cols-3">
          <FormField label="Début (datetime)">
            <input type="datetime-local" className="w-full" value={start} onChange={(e) => setStart(e.target.value)} />
          </FormField>
          <FormField label="Fin (datetime)">
            <input type="datetime-local" className="w-full" value={end} onChange={(e) => setEnd(e.target.value)} />
          </FormField>
          <FormField label="Heure min">
            <input type="time" className="w-full" value={heureMin} onChange={(e) => setHeureMin(e.target.value)} />
          </FormField>
          <FormField label="Heure max">
            <input type="time" className="w-full" value={heureMax} onChange={(e) => setHeureMax(e.target.value)} />
          </FormField>
        </div>
        <div className="mt-4 flex items-center gap-3">
          <button
            className="btn btn-primary"
            onClick={handleGenerate}
            disabled={mutation.isPending}
          >
            {mutation.isPending ? "Génération..." : "Générer"}
          </button>
          <span className="text-sm text-slate-600">
            {mutation.isError ? "Erreur lors de la génération." : null}
          </span>
        </div>
      </Section>

      {mutation.data ? (
        <Section title="Résultat">
          <DataTable
            rows={[mutation.data]}
            columns={[
              { key: "periode_debut", label: "Début" },
              { key: "periode_fin", label: "Fin" },
              { key: "heures_inscrites", label: "Heures prévues" },
              { key: "heures_suivies", label: "Heures suivies" },
              { key: "heures_abs_non_justifiees", label: "Absences non justifiées" },
            ]}
          />
        </Section>
      ) : null}
    </div>
  );
}
