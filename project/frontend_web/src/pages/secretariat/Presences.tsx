import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { secretariatListPresences } from "../../api/secretariat";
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

export default function SecretariatPresencesPage() {
  const [studentMat, setStudentMat] = useState("");
  const [ueCode, setUeCode] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [heureMin, setHeureMin] = useState("");
  const [heureMax, setHeureMax] = useState("");

  const { data, isLoading, error } = useQuery({
    queryKey: ["secretariat", "presences", studentMat, ueCode, start, end, heureMin, heureMax],
    queryFn: () =>
      secretariatListPresences({
        student_matricule: studentMat || null,
        ue_code: ueCode || null,
        start: start || null,
        end: end || null,
        heure_min: heureMin || null,
        heure_max: heureMax || null,
      }),
  });

  return (
    <div className="space-y-6">
      <Section title="Consultation des présences">
        <div className="mb-4 grid gap-4 sm:grid-cols-3">
          <FormField label="Matricule étudiant">
            <input className="w-full" value={studentMat} onChange={(e) => setStudentMat(e.target.value)} />
          </FormField>
          <FormField label="UE Code">
            <input className="w-full" value={ueCode} onChange={(e) => setUeCode(e.target.value)} />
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

        {isLoading ? <div>Chargement...</div> : null}
        {error ? <div className="text-sm text-red-600">Erreur lors du chargement.</div> : null}
        {data ? (
          <DataTable
            rows={data}
            columns={[
              { key: "student_matricule", label: "Étudiant" },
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
