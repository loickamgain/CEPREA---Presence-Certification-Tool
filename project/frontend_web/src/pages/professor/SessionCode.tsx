import React, { useState } from "react";
import { useParams } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import QRCode from "react-qr-code";
import { professorGenerateSessionCode, professorRevokeSessionCode, SessionCodeWithDisplay } from "../../api/professor";
import { Section } from "../../components/ui/Section";
import { FormField } from "../../components/ui/FormField";
import { Badge } from "../../components/ui/Badge";

export default function ProfessorSessionCodePage() {
  const { sessionId } = useParams();
  const [validityMinutes, setValidityMinutes] = useState<string>("15");
  const [current, setCurrent] = useState<SessionCodeWithDisplay | null>(null);

  const generateMutation = useMutation({
    mutationFn: professorGenerateSessionCode,
    onSuccess: (data) => setCurrent(data),
  });

  const revokeMutation = useMutation({
    mutationFn: professorRevokeSessionCode,
    onSuccess: (data) => {
      if (current) {
        setCurrent({ ...current, session_code: data });
      }
    },
  });

  if (!sessionId) {
    return <div className="text-sm text-red-600">Session ID manquant dans l'URL.</div>;
  }

  const handleGenerate = () => {
    console.assert(validityMinutes.trim().length > 0, "[ProfessorSessionCode] validité requise");
    generateMutation.mutate({
      session_id: sessionId,
      validity_minutes: Number(validityMinutes || 15),
    });
  };

  const handleRevoke = () => {
    console.assert(Boolean(current?.session_code?.id), "[ProfessorSessionCode] session_code.id requis");
    if (current?.session_code?.id) {
      revokeMutation.mutate(current.session_code.id);
    }
  };

  return (
    <div className="space-y-6">
      <Section title="Générer un code de session" description={`Session: ${sessionId}`}>
        <div className="form-grid sm:grid-cols-3">
          <FormField label="Validité (minutes)">
            <input
              className="w-full"
              value={validityMinutes}
              onChange={(e) => setValidityMinutes(e.target.value)}
            />
          </FormField>
          <div className="flex items-end">
            <button
              className="btn btn-primary w-full"
              onClick={handleGenerate}
              disabled={generateMutation.isPending}
            >
              {generateMutation.isPending ? "Génération..." : "Générer le code"}
            </button>
          </div>
        </div>
      </Section>

      <Section title="Code actif">
        {!current ? (
          <div className="text-sm text-slate-600">Aucun code généré pour l'instant.</div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            <div className="space-y-2 text-sm">
              <div>
                <span className="font-medium">Code alphanumérique:</span>{" "}
                <code className="rounded bg-slate-50 px-2 py-1">{current.code_alphanum}</code>
              </div>
              <div>
                <span className="font-medium">QR payload:</span>{" "}
                <code className="rounded bg-slate-50 px-2 py-1">{current.qr_payload}</code>
              </div>
              <div>
                <span className="font-medium">Expire à:</span>{" "}
                {current.session_code.expires_at}
              </div>
              <div>
                <span className="font-medium">Statut:</span>{" "}
                <Badge variant={current.session_code.consumed ? "danger" : "success"}>
                  {current.session_code.consumed ? "Révoqué" : "Actif"}
                </Badge>
              </div>
              <button
                className="btn btn-secondary btn-xs"
                onClick={handleRevoke}
                disabled={revokeMutation.isPending || current.session_code.consumed}
              >
                {current.session_code.consumed ? "Déjà révoqué" : "Révoquer le code"}
              </button>
            </div>
            <div className="surface-card flex items-center justify-center p-4">
              {/* QRCode renders as an SVG, keep container centered */}
              <QRCode value={current.qr_payload} size={180} />
            </div>
          </div>
        )}
      </Section>
    </div>
  );
}
