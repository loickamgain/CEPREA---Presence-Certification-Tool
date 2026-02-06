import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { studentGetPresences } from "../../api/student";
import { Section } from "../../components/ui/Section";
import { DataTable } from "../../components/ui/DataTable";
import { FormField } from "../../components/ui/FormField";
import { Badge } from "../../components/ui/Badge";

const STATUS_VARIANT: Record<string, "success" | "warn" | "danger" | "neutral"> = {
  PRESENT: "success",
  EXCUSE_PARALLELE: "warn",
  ABSENCE_JUSTIFIEE: "warn",
  ABSENCE_NON_JUSTIFIEE: "danger",
};

export default function StudentPresencesPage() {
  const [start, setStart] = useState<string>("");
  const [end, setEnd] = useState<string>("");

  const { data, isLoading, error } = useQuery({
    queryKey: ["student", "presences", start, end],
    queryFn: () => studentGetPresences({ start: start || null, end: end || null }),
  });

  return (
    <div className="space-y-6">
      <Section title="Mes présences" description="Historique des présences enregistrées.">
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
              { key: "session_id", label: "Session" },
              {
                key: "status",
                label: "Statut",
                render: (row) => (
                  <Badge variant={STATUS_VARIANT[row.status] ?? "neutral"}>{row.status}</Badge>
                ),
              },
              { key: "heures_comptees", label: "Heures" },
              { key: "horodatage", label: "Horodatage" },
            ]}
          />
        ) : null}
      </Section>
    </div>
  );
}
