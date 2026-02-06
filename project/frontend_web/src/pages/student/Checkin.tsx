import React, { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { studentCheckin } from "../../api/student";
import { Section } from "../../components/ui/Section";
import { FormField } from "../../components/ui/FormField";

export default function StudentCheckinPage() {
  const [sessionCodeId, setSessionCodeId] = useState("");
  const checkinMutation = useMutation({ mutationFn: studentCheckin });

  const handleCheckin = () => {
    console.assert(sessionCodeId.trim().length > 0, "[StudentCheckin] sessionCodeId requis");
    checkinMutation.mutate({ session_code_id: sessionCodeId });
  };

  return (
    <div className="space-y-6">
      <Section title="Check-in" description="Valider une présence via un code de session (QR).">
        <div className="grid gap-4 sm:grid-cols-3">
          <FormField label="Session code ID (QR payload)">
            <input
              className="w-full"
              value={sessionCodeId}
              onChange={(e) => setSessionCodeId(e.target.value)}
              placeholder="UUID du SessionCode"
            />
          </FormField>
          <div className="flex items-end">
            <button
              className="btn btn-primary w-full"
              onClick={handleCheckin}
              disabled={checkinMutation.isPending}
            >
              {checkinMutation.isPending ? "Validation..." : "Valider ma présence"}
            </button>
          </div>
          <div className="flex items-end text-sm text-slate-600">
            {checkinMutation.isSuccess ? "Présence enregistrée." : null}
            {checkinMutation.isError ? "Erreur lors du check-in." : null}
          </div>
        </div>
      </Section>
    </div>
  );
}
