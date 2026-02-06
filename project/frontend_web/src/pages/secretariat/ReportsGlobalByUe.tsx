import React, { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { secretariatReportGlobalByUe } from "../../api/secretariat";
import { Section } from "../../components/ui/Section";
import { DataTable } from "../../components/ui/DataTable";
import { FormField } from "../../components/ui/FormField";

export default function SecretariatReportsGlobalByUePage() {
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [heureMin, setHeureMin] = useState("");
  const [heureMax, setHeureMax] = useState("");

  const mutation = useMutation({ mutationFn: secretariatReportGlobalByUe });

  const handleGenerate = () => {
    mutation.mutate({ start, end, heure_min: heureMin || null, heure_max: heureMax || null });
  };

  return (
    <div className="space-y-6">
      <Section title="Rapport global par UE" description="Statistiques globales par UE.">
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
            rows={mutation.data}
            columns={[
              { key: "ue_code", label: "UE" },
              { key: "ue_intitule", label: "Intitulé" },
              { key: "bloc", label: "Bloc" },
              { key: "heures_inscrites", label: "Heures prévues" },
              { key: "heures_suivies", label: "Heures suivies" },
            ]}
          />
        </Section>
      ) : null}
    </div>
  );
}
