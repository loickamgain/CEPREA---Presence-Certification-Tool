import React, { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { secretariatExportGlobalCsv } from "../../api/secretariat";
import { downloadBlob } from "../_utils";
import { Section } from "../../components/ui/Section";
import { FormField } from "../../components/ui/FormField";

export default function SecretariatReportsGlobalExportCsvPage() {
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [heureMin, setHeureMin] = useState("");
  const [heureMax, setHeureMax] = useState("");

  const mutation = useMutation({
    mutationFn: secretariatExportGlobalCsv,
    onSuccess: (blob) => {
      const name = `rapport_global_${start || "start"}_${end || "end"}.csv`;
      downloadBlob(name, blob);
    },
  });

  const handleExport = () => {
    mutation.mutate({ start, end, heure_min: heureMin || null, heure_max: heureMax || null });
  };

  return (
    <div className="space-y-6">
      <Section title="Export CSV - Rapport global">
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
            onClick={handleExport}
            disabled={mutation.isPending}
          >
            {mutation.isPending ? "Export..." : "Télécharger CSV"}
          </button>
          <span className="text-sm text-slate-600">
            {mutation.isError ? "Erreur lors de l'export." : null}
          </span>
        </div>
      </Section>
    </div>
  );
}
