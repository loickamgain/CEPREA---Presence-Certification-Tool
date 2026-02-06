import React, { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { professorEnrollUE } from "../../api/professor";
import { Section } from "../../components/ui/Section";
import { FormField } from "../../components/ui/FormField";

export default function ProfessorUeEnrollPage() {
  const [ueCode, setUeCode] = useState("");
  const enrollMutation = useMutation({ mutationFn: professorEnrollUE });

  const handleEnroll = () => {
    console.assert(ueCode.trim().length > 0, "[ProfessorUeEnroll] ueCode requis");
    enrollMutation.mutate({ ue_code: ueCode });
  };

  return (
    <div className="space-y-6">
      <Section title="Associer une UE" description="Associer le professeur à une UE qu'il dispense.">
        <div className="grid gap-4 sm:grid-cols-3">
          <FormField label="Code UE">
            <input
              className="w-full"
              value={ueCode}
              onChange={(e) => setUeCode(e.target.value)}
              placeholder="ex: IHDCB132"
            />
          </FormField>
          <div className="flex items-end">
            <button
              className="btn btn-primary w-full"
              onClick={handleEnroll}
              disabled={enrollMutation.isPending}
            >
              {enrollMutation.isPending ? "Association..." : "Associer"}
            </button>
          </div>
          <div className="flex items-end text-sm text-slate-600">
            {enrollMutation.isSuccess ? "Association enregistrée." : null}
            {enrollMutation.isError ? "Erreur lors de l'association." : null}
          </div>
        </div>
      </Section>
    </div>
  );
}
