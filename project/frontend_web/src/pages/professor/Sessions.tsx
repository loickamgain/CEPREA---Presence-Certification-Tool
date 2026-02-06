import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { professorGetSessions } from "../../api/professor";
import { PATHS } from "../../router/paths";
import { Section } from "../../components/ui/Section";
import { DataTable } from "../../components/ui/DataTable";
import { FormField } from "../../components/ui/FormField";

export default function ProfessorSessionsPage() {
  const [start, setStart] = useState<string>("");
  const [end, setEnd] = useState<string>("");
  const [ueCode, setUeCode] = useState<string>("");
  const [heureMin, setHeureMin] = useState<string>("");
  const [heureMax, setHeureMax] = useState<string>("");

  const { data, isLoading, error } = useQuery({
    queryKey: ["professor", "sessions", start, end, ueCode, heureMin, heureMax],
    queryFn: () =>
      professorGetSessions({
        start: start || null,
        end: end || null,
        ue_code: ueCode || null,
        heure_min: heureMin || null,
        heure_max: heureMax || null,
      }),
  });

  return (
    <div className="space-y-6">
      <Section title="Mes sessions (professeur)" description="Sessions des UE enseignées.">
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
          <FormField label="UE (optionnel)">
            <input
              className="w-full"
              value={ueCode}
              onChange={(e) => setUeCode(e.target.value)}
              placeholder="code UE"
            />
          </FormField>
          <FormField label="Heure min">
            <input
              type="time"
              className="w-full"
              value={heureMin}
              onChange={(e) => setHeureMin(e.target.value)}
            />
          </FormField>
          <FormField label="Heure max">
            <input
              type="time"
              className="w-full"
              value={heureMax}
              onChange={(e) => setHeureMax(e.target.value)}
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
              {
                key: "actions",
                label: "Actions",
                render: (row) => (
                  <div className="flex flex-wrap gap-2">
                    <Link
                      className="btn btn-secondary btn-xs"
                      to={PATHS.professor.sessionCode.replace(":sessionId", row.id)}
                    >
                      Code session
                    </Link>
                    <Link
                      className="btn btn-secondary btn-xs"
                      to={PATHS.professor.sessionPresences.replace(":sessionId", row.id)}
                    >
                      Présences
                    </Link>
                  </div>
                ),
              },
            ]}
          />
        ) : null}
      </Section>
    </div>
  );
}
