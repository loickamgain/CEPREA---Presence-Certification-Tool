import React, { useState } from "react";
import { useParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { secretariatDeleteSession, secretariatGetSession, secretariatUpdateSession } from "../../api/secretariat";
import { Section } from "../../components/ui/Section";
import { FormField } from "../../components/ui/FormField";

export default function SecretariatSessionDetailPage() {
  const { sessionId } = useParams();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["secretariat", "session", sessionId],
    queryFn: () => secretariatGetSession(sessionId as string),
    enabled: !!sessionId,
  });

  const updateMutation = useMutation({
    mutationFn: (payload: any) => secretariatUpdateSession(sessionId as string, payload),
    onSuccess: () => refetch(),
  });
  const deleteMutation = useMutation({
    mutationFn: () => secretariatDeleteSession(sessionId as string),
  });

  const [locationNom, setLocationNom] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [sessionType, setSessionType] = useState("CM");

  if (!sessionId) {
    return <div className="text-sm text-red-600">Session ID manquant dans l'URL.</div>;
  }

  const handleUpdate = () => {
    console.assert(typeof sessionId === "string", "[SessionDetail] sessionId requis");
    updateMutation.mutate({
      location_nom: locationNom || undefined,
      session_type: sessionType || undefined,
      start_time: startTime || undefined,
      end_time: endTime || undefined,
    });
  };

  return (
    <div className="space-y-6">
      <Section title="Détail session" description={`Session: ${sessionId}`}>
        {isLoading ? <div>Chargement...</div> : null}
        {error ? <div className="text-sm text-red-600">Erreur lors du chargement.</div> : null}
        {data ? (
          <div className="text-sm text-slate-700">
            <div>UE: {data.ue_code}</div>
            <div>Jour: {data.jour}</div>
            <div>Heure: {data.start_time} - {data.end_time}</div>
            <div>Salle: {data.location_nom ?? "-"}</div>
            <div>Type: {data.session_type}</div>
          </div>
        ) : null}
      </Section>

      <Section title="Mettre à jour la session">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Salle (optionnel)">
            <input className="w-full" value={locationNom} onChange={(e) => setLocationNom(e.target.value)} />
          </FormField>
          <FormField label="Type (CM/TP)">
            <select className="w-full" value={sessionType} onChange={(e) => setSessionType(e.target.value)}>
              <option value="CM">CM</option>
              <option value="TP">TP</option>
            </select>
          </FormField>
          <FormField label="Heure début">
            <input type="time" className="w-full" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
          </FormField>
          <FormField label="Heure fin">
            <input type="time" className="w-full" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
          </FormField>
        </div>
        <div className="mt-4 flex items-center gap-3">
          <button
            className="btn btn-primary"
            onClick={handleUpdate}
            disabled={updateMutation.isPending}
          >
            {updateMutation.isPending ? "Mise à jour..." : "Mettre à jour"}
          </button>
          <button
            className="btn btn-danger"
            onClick={() => deleteMutation.mutate()}
            disabled={deleteMutation.isPending}
          >
            Supprimer
          </button>
          <span className="text-sm text-slate-600">
            {updateMutation.isSuccess ? "Session mise à jour." : null}
            {updateMutation.isError ? "Erreur lors de la mise à jour." : null}
            {deleteMutation.isSuccess ? "Session supprimée." : null}
          </span>
        </div>
      </Section>
    </div>
  );
}
