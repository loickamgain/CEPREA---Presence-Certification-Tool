import React, { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { secretariatReportStudent, secretariatExportStudentCsv } from "../../api/secretariat";
import { downloadBlob } from "../_utils";
import { Section } from "../../components/ui/Section";
import { DataTable } from "../../components/ui/DataTable";
import { FormField } from "../../components/ui/FormField";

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
