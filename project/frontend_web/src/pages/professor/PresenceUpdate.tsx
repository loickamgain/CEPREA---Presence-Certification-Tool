import React, { useState } from "react";
import { useParams } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { professorUpdatePresence } from "../../api/professor";
import { Section } from "../../components/ui/Section";
import { FormField } from "../../components/ui/FormField";

const STATUSES = [
  "PRESENT",
  "EXCUSE_PARALLELE",
  "ABSENCE_JUSTIFIEE",
  "ABSENCE_NON_JUSTIFIEE",
];

export default function ProfessorPresenceUpdatePage() {
  const { presenceId } = useParams();
  const [status, setStatus] = useState("PRESENT");
  const [hours, setHours] = useState("");

  const mutation = useMutation({
    mutationFn: (payload: { status?: string; heures_comptees?: number | string }) =>
      professorUpdatePresence(presenceId as string, payload),
  });

  if (!presenceId) {
    return <div className="text-sm text-red-600">Presence ID manquant dans l'URL.</div>;
  }

  const handleUpdate = () => {
    console.assert(typeof presenceId === "string", "[ProfessorPresenceUpdate] presenceId requis");
    mutation.mutate({
      status,
      heures_comptees: hours ? Number(hours) : undefined,
    });
  };

  return (
    <div className="space-y-6">
      <Section title="Mettre à jour une présence" description={`Presence: ${presenceId}`}>
        <div className="form-stack">
          <div className="form-grid sm:grid-cols-2">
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
                placeholder="ex: 1.5"
              />
            </FormField>
          </div>
          <div className="form-actions">
            <button
              className="btn btn-primary"
              onClick={handleUpdate}
              disabled={mutation.isPending}
            >
              {mutation.isPending ? "Mise à jour..." : "Mettre à jour"}
            </button>
            <span className="text-sm text-slate-600">
              {mutation.isSuccess ? "Présence mise à jour." : null}
              {mutation.isError ? "Erreur lors de la mise à jour." : null}
            </span>
          </div>
        </div>
      </Section>
    </div>
  );
}
