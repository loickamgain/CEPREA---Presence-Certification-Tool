import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { studentGetStatsByUE } from "../../api/student";
import { Section } from "../../components/ui/Section";
import { DataTable } from "../../components/ui/DataTable";
import { FormField } from "../../components/ui/FormField";

export default function StudentStatsByUePage() {
  const [start, setStart] = useState<string>("");
  const [end, setEnd] = useState<string>("");

  const { data, isLoading, error } = useQuery({
    queryKey: ["student", "stats", "by-ue", start, end],
    // Pass empty filters as null for a broader default.
    queryFn: () => studentGetStatsByUE({ start: start || null, end: end || null }),
  });

  return (
    <div className="space-y-6">
      <Section title="Statistiques par UE" description="Heures suivies / absences par UE.">
        <div className="mb-4 grid gap-4 sm:grid-cols-3">
          <FormField label="Début (datetime)">
            <input
              type="datetime-local"
              className="w-full"
              value={start}
              onChange={(e) => setStart(e.target.value)}
            />
          </FormField>
          <FormField label="Fin (datetime)">
            <input
              type="datetime-local"
              className="w-full"
              value={end}
              onChange={(e) => setEnd(e.target.value)}
            />
          </FormField>
        </div>

        {isLoading ? <div>Chargement...</div> : null}
        {error ? <div className="text-sm text-red-600">Erreur lors du chargement.</div> : null}
        {data ? (
          <DataTable
            rows={data}
            columns={[
              { key: "ue_code", label: "UE" },
              { key: "ue_intitule", label: "Intitulé" },
              { key: "heures_inscrites", label: "Heures prévues" },
              { key: "heures_suivies", label: "Heures suivies" },
              { key: "heures_abs_non_justifiees", label: "Absences non justifiées" },
            ]}
          />
        ) : null}
      </Section>
    </div>
  );
}
