import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { studentGetSessions } from "../../api/student";
import { Section } from "../../components/ui/Section";
import { DataTable } from "../../components/ui/DataTable";
import { FormField } from "../../components/ui/FormField";

export default function StudentSessionsPage() {
  const [start, setStart] = useState<string>("");
  const [end, setEnd] = useState<string>("");

  const { data, isLoading, error } = useQuery({
    queryKey: ["student", "sessions", start, end],
    // Keep filters optional for a wider default list.
    queryFn: () => studentGetSessions({ start: start || null, end: end || null }),
  });

  return (
    <div className="space-y-6">
      <Section title="Mes sessions" description="Liste des sessions planifiées pour vos UE.">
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
              { key: "jour", label: "Jour" },
              { key: "start_time", label: "Début" },
              { key: "end_time", label: "Fin" },
              { key: "session_type", label: "Type" },
              { key: "location_nom", label: "Salle" },
            ]}
          />
        ) : null}
      </Section>
    </div>
  );
}
