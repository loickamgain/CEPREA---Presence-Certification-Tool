import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { secretariatCreateSession, secretariatListSessions } from "../../api/secretariat";
import { PATHS } from "../../router/paths";
import { Section } from "../../components/ui/Section";
import { DataTable } from "../../components/ui/DataTable";
import { FormField } from "../../components/ui/FormField";

export default function SecretariatSessionsPage() {
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["secretariat", "sessions", start, end],
    queryFn: () => secretariatListSessions({ start: start || null, end: end || null }),
  });

  const createMutation = useMutation({
    mutationFn: secretariatCreateSession,
    onSuccess: () => refetch(),
  });

  const [ueCode, setUeCode] = useState("");
  const [isDistance, setIsDistance] = useState(false);
  const [locationNom, setLocationNom] = useState("");
  const [sessionType, setSessionType] = useState("CM");
  const [jour, setJour] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [dureeHeures, setDureeHeures] = useState("");
  const [groupe, setGroupe] = useState("");

  const handleCreate = () => {
    console.assert(ueCode.trim().length > 0, "[SecretariatSessions] ueCode requis");
    console.assert(jour.trim().length > 0, "[SecretariatSessions] jour requis");
    console.assert(startTime.trim().length > 0, "[SecretariatSessions] heure debut requise");
    console.assert(endTime.trim().length > 0, "[SecretariatSessions] heure fin requise");
    console.assert(isDistance || locationNom.trim().length > 0, "[SecretariatSessions] salle requise");

    createMutation.mutate({
      ue_code: ueCode,
      is_distance: isDistance,
      location_nom: isDistance ? null : locationNom,
      session_type: sessionType,
      jour,
      start_time: startTime,
      end_time: endTime,
      duree_heures: dureeHeures ? Number(dureeHeures) : undefined,
      groupe: groupe || undefined,
    });
  };

  return (
    <div className="space-y-6">
      <Section title="Sessions" description="Création et listing des sessions.">
        <div className="mb-4 grid gap-4 sm:grid-cols-3">
          <FormField label="Début (datetime)">
            <input type="datetime-local" className="w-full" value={start} onChange={(e) => setStart(e.target.value)} />
          </FormField>
          <FormField label="Fin (datetime)">
            <input type="datetime-local" className="w-full" value={end} onChange={(e) => setEnd(e.target.value)} />
          </FormField>
        </div>

        {isLoading ? <div>Chargement...</div> : null}
        {error ? <div className="text-sm text-red-600">Erreur lors du chargement.</div> : null}
        {data ? (
          <DataTable
            rows={data}
            columns={[
              { key: "id", label: "ID" },
              { key: "ue_code", label: "UE" },
              { key: "jour", label: "Jour" },
              { key: "start_time", label: "Début" },
              { key: "end_time", label: "Fin" },
              { key: "location_nom", label: "Salle" },
              {
                key: "actions",
                label: "Actions",
                render: (row) => (
                  <Link
                    className="btn btn-secondary btn-xs"
                    to={PATHS.secretariat.sessionDetail.replace(":sessionId", row.id)}
                  >
                    Détail
                  </Link>
                ),
              },
            ]}
          />
        ) : null}
      </Section>

      <Section title="Créer une session">
        <div className="grid gap-4 sm:grid-cols-3">
          <FormField label="UE Code">
            <input className="w-full" value={ueCode} onChange={(e) => setUeCode(e.target.value)} />
          </FormField>
          <FormField label="Type (CM/TP)">
            <select className="w-full" value={sessionType} onChange={(e) => setSessionType(e.target.value)}>
              <option value="CM">CM</option>
              <option value="TP">TP</option>
            </select>
          </FormField>
          <FormField label="Jour">
            <input type="date" className="w-full" value={jour} onChange={(e) => setJour(e.target.value)} />
          </FormField>
          <FormField label="Heure début">
            <input type="time" className="w-full" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
          </FormField>
          <FormField label="Heure fin">
            <input type="time" className="w-full" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
          </FormField>
          <FormField label="Durée (heures)">
            <input className="w-full" value={dureeHeures} onChange={(e) => setDureeHeures(e.target.value)} />
          </FormField>
          <FormField label="Groupe (optionnel)">
            <input className="w-full" value={groupe} onChange={(e) => setGroupe(e.target.value)} />
          </FormField>
          <FormField label="À distance ?">
            <input type="checkbox" className="h-4 w-4" checked={isDistance} onChange={(e) => setIsDistance(e.target.checked)} />
          </FormField>
          <FormField label="Salle (si présentiel)">
            <input className="w-full" value={locationNom} onChange={(e) => setLocationNom(e.target.value)} />
          </FormField>
        </div>
        <div className="mt-4 flex items-center gap-3">
          <button
            className="btn btn-primary"
            onClick={handleCreate}
            disabled={createMutation.isPending}
          >
            {createMutation.isPending ? "Création..." : "Créer"}
          </button>
          <span className="text-sm text-slate-600">
            {createMutation.isSuccess ? "Session créée." : null}
            {createMutation.isError ? "Erreur lors de la création." : null}
          </span>
        </div>
      </Section>
    </div>
  );
}
