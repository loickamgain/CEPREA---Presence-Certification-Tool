import React, { useMemo, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { secretariatReportStudentByUe } from "../../api/secretariat";
import { Section } from "../../components/ui/Section";
import { DataTable } from "../../components/ui/DataTable";
import { FormField } from "../../components/ui/FormField";
import { StackedHoursChart } from "../../components/ui/HoursCharts";

export default function SecretariatReportsStudentByUePage() {
  const [studentMat, setStudentMat] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [heureMin, setHeureMin] = useState("");
  const [heureMax, setHeureMax] = useState("");

  const mutation = useMutation({
    mutationFn: (args: any) => secretariatReportStudentByUe(studentMat, args),
  });

  const handleGenerate = () => {
    console.assert(studentMat.trim().length > 0, "[ReportsStudentByUe] studentMat requis");
    mutation.mutate({ start, end, heure_min: heureMin || null, heure_max: heureMax || null });
  };

  const chartRows = useMemo(() => {
    const rows = mutation.data ?? [];
    return [...rows]
      .map((row) => ({
        label: row.ue_code,
        detail: row.ue_intitule ?? undefined,
        heures_inscrites: Number(row.heures_inscrites ?? 0),
        heures_suivies: Number(row.heures_suivies ?? 0),
        heures_excusees_parallele: Number(row.heures_excusees_parallele ?? 0),
        heures_abs_justifiees: Number(row.heures_abs_justifiees ?? 0),
        heures_abs_non_justifiees: Number(row.heures_abs_non_justifiees ?? 0),
      }))
      .sort((a, b) => b.heures_inscrites - a.heures_inscrites)
      .slice(0, 12);
  }, [mutation.data]);

  return (
    <div className="space-y-6">
      <Section title="Rapport étudiant par UE">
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
          <span className="text-sm text-slate-600">
            {mutation.isError ? "Erreur lors de la génération." : null}
          </span>
        </div>
      </Section>

      {mutation.data ? (
        <Section title="Résultat">
          <div className="space-y-6">
            <StackedHoursChart rows={chartRows} title="Top 12 UE (étudiant)" />
            <DataTable
              rows={mutation.data}
              columns={[
                { key: "ue_code", label: "UE" },
                { key: "ue_intitule", label: "Intitulé" },
                { key: "heures_inscrites", label: "Heures prévues" },
                { key: "heures_suivies", label: "Heures suivies" },
                { key: "heures_excusees_parallele", label: "Heures excusées" },
                { key: "heures_abs_justifiees", label: "Absences justifiées" },
                { key: "heures_abs_non_justifiees", label: "Absences non justifiées" },
              ]}
            />
          </div>
        </Section>
      ) : null}
    </div>
  );
}
