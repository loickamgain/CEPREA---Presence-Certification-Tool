import React, { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { professorMarkManualPresence } from "../../api/professor";
import { Section } from "../../components/ui/Section";
import { FormField } from "../../components/ui/FormField";

const STATUSES = [
  "PRESENT",
  "EXCUSE_PARALLELE",
  "ABSENCE_JUSTIFIEE",
  "ABSENCE_NON_JUSTIFIEE",
];

export default function ProfessorManualPresencePage() {
  const [sessionId, setSessionId] = useState("");
  const [studentMat, setStudentMat] = useState("");
  const [status, setStatus] = useState("PRESENT");
  const [hours, setHours] = useState("");

  const mutation = useMutation({
    mutationFn: professorMarkManualPresence,
  });

  const handleSubmit = () => {
    console.assert(sessionId.trim().length > 0, "[ProfessorManualPresence] sessionId requis");
    console.assert(studentMat.trim().length > 0, "[ProfessorManualPresence] matricule requis");

    // Convert hours only when provided to avoid NaN payloads.
    mutation.mutate({
      session_id: sessionId,
      payload: {
        student_matricule: studentMat,
        status,
        heures_comptees: hours ? Number(hours) : undefined,
      },
    });
  };

  return (
    <div className="space-y-6">
      <Section title="Présence manuelle" description="Encoder une présence pour un étudiant.">
        <div className="form-stack">
          <div className="form-grid sm:grid-cols-2">
            <FormField label="Session ID">
              <input
                className="w-full"
                value={sessionId}
                onChange={(e) => setSessionId(e.target.value)}
              />
            </FormField>
            <FormField label="Matricule étudiant">
              <input
                className="w-full"
                value={studentMat}
                onChange={(e) => setStudentMat(e.target.value)}
              />
            </FormField>
            <FormField label="Statut">
              <select
                className="w-full"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Heures comptées (optionnel)">
              <input
                className="w-full"
                value={hours}
                onChange={(e) => setHours(e.target.value)}
                placeholder="ex: 2.0"
              />
            </FormField>
          </div>
          <div className="form-actions">
            <button
              className="btn btn-primary"
              onClick={handleSubmit}
              disabled={mutation.isPending}
            >
              {mutation.isPending ? "Enregistrement..." : "Enregistrer"}
            </button>
            <span className="text-sm text-slate-600">
              {mutation.isSuccess ? "Présence enregistrée." : null}
              {mutation.isError ? "Erreur lors de l'enregistrement." : null}
            </span>
          </div>
        </div>
      </Section>
    </div>
  );
}
