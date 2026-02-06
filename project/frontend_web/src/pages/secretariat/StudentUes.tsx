import React, { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { secretariatEnrollStudentUe } from "../../api/secretariat";
import { Section } from "../../components/ui/Section";
import { FormField } from "../../components/ui/FormField";

export default function SecretariatStudentUesPage() {
  const [studentMat, setStudentMat] = useState("");
  const [ueCode, setUeCode] = useState("");

  const mutation = useMutation({ mutationFn: secretariatEnrollStudentUe });

  const handleEnroll = () => {
    console.assert(studentMat.trim().length > 0, "[SecretariatStudentUes] studentMat requis");
    console.assert(ueCode.trim().length > 0, "[SecretariatStudentUes] ueCode requis");
    mutation.mutate({ user_matricule: studentMat, ue_code: ueCode });
  };

  return (
    <div className="space-y-6">
      <Section title="Inscrire un étudiant à une UE">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Matricule étudiant">
            <input className="w-full" value={studentMat} onChange={(e) => setStudentMat(e.target.value)} />
          </FormField>
          <FormField label="Code UE">
            <input className="w-full" value={ueCode} onChange={(e) => setUeCode(e.target.value)} />
          </FormField>
        </div>
        <div className="mt-4 flex items-center gap-3">
          <button
            className="btn btn-primary"
            onClick={handleEnroll}
            disabled={mutation.isPending}
          >
            {mutation.isPending ? "Enregistrement..." : "Inscrire"}
          </button>
          <span className="text-sm text-slate-600">
            {mutation.isSuccess ? "Inscription enregistrée." : null}
            {mutation.isError ? "Erreur lors de l'inscription." : null}
          </span>
        </div>
      </Section>
    </div>
  );
}
