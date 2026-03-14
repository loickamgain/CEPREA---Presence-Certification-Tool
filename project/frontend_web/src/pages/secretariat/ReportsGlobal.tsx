import React, { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  secretariatExportGlobalCsv,
  secretariatExportGlobalPdf,
  secretariatListReportsHistory,
  secretariatReportGlobal,
} from "../../api/secretariat";
import { downloadBlob } from "../_utils";
import { Section } from "../../components/ui/Section";
import { DataTable } from "../../components/ui/DataTable";
import { FormField } from "../../components/ui/FormField";
import { HoursBreakdownChart } from "../../components/ui/HoursCharts";

export default function SecretariatReportsGlobalPage() {
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [heureMin, setHeureMin] = useState("");
  const [heureMax, setHeureMax] = useState("");

  const mutation = useMutation({ mutationFn: secretariatReportGlobal });
  const exportCsvMutation = useMutation({
    mutationFn: secretariatExportGlobalCsv,
    onSuccess: (blob) => {
      const name = `rapport_global_${start || "start"}_${end || "end"}.csv`;
      downloadBlob(name, blob);
    },
  });
  const exportPdfMutation = useMutation({
    mutationFn: secretariatExportGlobalPdf,
    onSuccess: (blob) => {
      const name = `rapport_global_${start || "start"}_${end || "end"}.pdf`;
      downloadBlob(name, blob);
    },
  });
  const historyQuery = useQuery({
    queryKey: ["secretariat", "reports", "history", "global"],
    queryFn: () => secretariatListReportsHistory({ scope: "GLOBAL", limit: 10, offset: 0 }),
  });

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
          <button
            className="btn btn-secondary"
            onClick={() =>
              exportCsvMutation.mutate({
                start,
                end,
                heure_min: heureMin || null,
                heure_max: heureMax || null,
              })
            }
            disabled={exportCsvMutation.isPending}
          >
            {exportCsvMutation.isPending ? "Export CSV..." : "Télécharger CSV"}
          </button>
          <button
            className="btn btn-secondary"
            onClick={() =>
              exportPdfMutation.mutate({
                start,
                end,
                heure_min: heureMin || null,
                heure_max: heureMax || null,
              })
            }
            disabled={exportPdfMutation.isPending}
          >
            {exportPdfMutation.isPending ? "Export PDF..." : "Télécharger PDF"}
          </button>
          <span className="text-sm text-slate-600">
            {mutation.isError || exportCsvMutation.isError || exportPdfMutation.isError
              ? "Erreur lors de l'action."
              : null}
          </span>
        </div>
      </Section>

      {mutation.data ? (
        <Section title="Résultat">
          <div className="grid gap-6 lg:grid-cols-2">
            <DataTable
              rows={[mutation.data]}
              columns={[
                { key: "periode_debut", label: "Début" },
                { key: "periode_fin", label: "Fin" },
                { key: "heures_inscrites", label: "Heures prévues" },
                { key: "heures_suivies", label: "Heures suivies" },
                { key: "heures_excusees_parallele", label: "Heures excusées" },
                { key: "heures_abs_justifiees", label: "Absences justifiées" },
                { key: "heures_abs_non_justifiees", label: "Absences non justifiées" },
              ]}
            />
            <HoursBreakdownChart
              title="Répartition des heures"
              data={{
                heures_suivies: Number(mutation.data.heures_suivies ?? 0),
                heures_excusees_parallele: Number(mutation.data.heures_excusees_parallele ?? 0),
                heures_abs_justifiees: Number(mutation.data.heures_abs_justifiees ?? 0),
                heures_abs_non_justifiees: Number(mutation.data.heures_abs_non_justifiees ?? 0),
              }}
            />
          </div>
        </Section>
      ) : null}

      <Section title="Historique récent">
        <DataTable
          rows={historyQuery.data ?? []}
          empty="Aucun rapport global enregistré."
          columns={[
            { key: "date_generation", label: "Généré le" },
            { key: "periode_debut", label: "Début" },
            { key: "periode_fin", label: "Fin" },
            { key: "heures_inscrites", label: "Heures prévues" },
            { key: "heures_suivies", label: "Heures suivies" },
          ]}
        />
      </Section>
    </div>
  );
}
