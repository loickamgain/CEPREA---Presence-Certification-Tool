import React, { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  secretariatExportStudentCsv,
  secretariatExportStudentPdf,
  secretariatListReportsHistory,
  secretariatReportStudent,
} from "../../api/secretariat";
import { downloadBlob } from "../_utils";
import { Section } from "../../components/ui/Section";
import { DataTable } from "../../components/ui/DataTable";
import { FormField } from "../../components/ui/FormField";
import { HoursBreakdownChart } from "../../components/ui/HoursCharts";

export default function SecretariatReportsStudentPage() {
  const [studentMat, setStudentMat] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [heureMin, setHeureMin] = useState("");
  const [heureMax, setHeureMax] = useState("");

  const mutation = useMutation({ mutationFn: (args: any) => secretariatReportStudent(studentMat, args) });
  const exportMutation = useMutation({
    mutationFn: (args: any) => secretariatExportStudentCsv(studentMat, args),
    onSuccess: (blob) => {
      const name = `rapport_etudiant_${studentMat || "student"}_${start || "start"}_${end || "end"}.csv`;
      downloadBlob(name, blob);
    },
  });
  const exportPdfMutation = useMutation({
    mutationFn: (args: any) => secretariatExportStudentPdf(studentMat, args),
    onSuccess: (blob) => {
      const name = `rapport_etudiant_${studentMat || "student"}_${start || "start"}_${end || "end"}.pdf`;
      downloadBlob(name, blob);
    },
  });
  const historyQuery = useQuery({
    queryKey: ["secretariat", "reports", "history", "student", studentMat],
    queryFn: () => secretariatListReportsHistory({ scope: "ETUDIANT", student_matricule: studentMat, limit: 10, offset: 0 }),
    enabled: studentMat.trim().length > 0,
  });

  const handleGenerate = () => {
    console.assert(studentMat.trim().length > 0, "[ReportsStudent] studentMat requis");
    mutation.mutate({ start, end, heure_min: heureMin || null, heure_max: heureMax || null });
  };

  const handleExport = () => {
    console.assert(studentMat.trim().length > 0, "[ReportsStudent] studentMat requis");
    exportMutation.mutate({ start, end, heure_min: heureMin || null, heure_max: heureMax || null });
  };

  return (
    <div className="space-y-6">
      <Section title="Rapport étudiant">
        <div className="grid gap-4 sm:grid-cols-3">
          <FormField label="Matricule étudiant">
            <input className="w-full" value={studentMat} onChange={(e) => setStudentMat(e.target.value)} />
          </FormField>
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
            onClick={handleExport}
            disabled={exportMutation.isPending}
          >
            {exportMutation.isPending ? "Export..." : "Télécharger CSV"}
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
            {exportPdfMutation.isPending ? "Export..." : "Télécharger PDF"}
          </button>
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
          empty="Renseignez un matricule pour voir l'historique."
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
