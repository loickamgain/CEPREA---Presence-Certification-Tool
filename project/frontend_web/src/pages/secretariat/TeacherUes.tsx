import React, { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { secretariatAssignTeacherUe } from "../../api/secretariat";
import { Section } from "../../components/ui/Section";
import { FormField } from "../../components/ui/FormField";

export default function SecretariatTeacherUesPage() {
  const [teacherMat, setTeacherMat] = useState("");
  const [ueCode, setUeCode] = useState("");

  const mutation = useMutation({ mutationFn: secretariatAssignTeacherUe });

  const handleAssign = () => {
    console.assert(teacherMat.trim().length > 0, "[SecretariatTeacherUes] teacherMat requis");
    console.assert(ueCode.trim().length > 0, "[SecretariatTeacherUes] ueCode requis");
    mutation.mutate({ user_matricule: teacherMat, ue_code: ueCode });
  };

  return (
    <div className="space-y-6">
      <Section title="Affecter un professeur à une UE">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Matricule professeur">
            <input className="w-full" value={teacherMat} onChange={(e) => setTeacherMat(e.target.value)} />
          </FormField>
          <FormField label="Code UE">
            <input className="w-full" value={ueCode} onChange={(e) => setUeCode(e.target.value)} />
          </FormField>
        </div>
        <div className="mt-4 flex items-center gap-3">
          <button
            className="btn btn-primary"
            onClick={handleAssign}
            disabled={mutation.isPending}
          >
            {mutation.isPending ? "Enregistrement..." : "Affecter"}
          </button>
          <span className="text-sm text-slate-600">
            {mutation.isSuccess ? "Affectation enregistrée." : null}
            {mutation.isError ? "Erreur lors de l'affectation." : null}
          </span>
        </div>
      </Section>
    </div>
  );
}
