import React, { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { normalizeApiError } from "../../api/http";
import { studentCheckin, studentGetSessions } from "../../api/student";
import { Section } from "../../components/ui/Section";
import { DataTable } from "../../components/ui/DataTable";
import { EmptyState } from "../../components/ui/EmptyState";
import { FormField } from "../../components/ui/FormField";
import { Input } from "../../components/ui/Input";
import { Modal } from "../../components/ui/Modal";

export default function StudentCheckinPage() {
  const [sessionCodeId, setSessionCodeId] = useState("");
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [checkinOpen, setCheckinOpen] = useState(false);
  const [clock, setClock] = useState(Date.now());
  const checkinMutation = useMutation({ mutationFn: studentCheckin });

  const { start, end, key, todayStr } = useMemo(() => {
    const now = new Date();
    const today = formatDate(now);
    const tomorrow = formatDate(addDays(now, 1));
    return {
      start: `${today}T00:00:00`,
      end: `${tomorrow}T00:00:00`,
      key: today,
      todayStr: today,
    };
  }, []);

  const sessionsQuery = useQuery({
    queryKey: ["student", "checkin", "sessions", key],
    queryFn: () => studentGetSessions({ start, end }),
  });

  const todaysSessions = useMemo(() => {
    const sessions = sessionsQuery.data ?? [];
    return [...sessions].sort((a, b) => {
      const aDate = new Date(`${a.jour}T${a.start_time}`);
      const bDate = new Date(`${b.jour}T${b.start_time}`);
      return aDate.getTime() - bDate.getTime();
    });
  }, [sessionsQuery.data]);

  const selectedSession = todaysSessions.find((s) => s.id === selectedSessionId) ?? null;

  useEffect(() => {
    const id = window.setInterval(() => setClock(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const nowMinutes = useMemo(() => {
    const now = new Date(clock);
    return now.getHours() * 60 + now.getMinutes();
  }, [clock]);

  const parseTimeToMinutes = (value?: string | null) => {
    if (!value) return null;
    const [h, m] = value.split(":");
    const hours = Number(h);
    const minutes = Number(m);
    if (Number.isNaN(hours) || Number.isNaN(minutes)) return null;
    return hours * 60 + minutes;
  };

  const canCheckin = (session: { jour: string; start_time: string; end_time: string }) => {
    if (session.jour !== todayStr) return false;
    const startMinutes = parseTimeToMinutes(session.start_time);
    const endMinutes = parseTimeToMinutes(session.end_time);
    if (startMinutes == null || endMinutes == null) return false;
    return nowMinutes >= startMinutes && nowMinutes <= endMinutes;
  };

  const openCheckin = (sessionId: string) => {
    const session = todaysSessions.find((s) => s.id === sessionId);
    if (!session || !canCheckin(session)) return;
    setSelectedSessionId(sessionId);
    setSessionCodeId("");
    setCheckinOpen(true);
  };

  const handleCheckin = () => {
    console.assert(sessionCodeId.trim().length > 0, "[StudentCheckin] sessionCodeId requis");
    console.assert(Boolean(selectedSessionId), "[StudentCheckin] session selection requise");
    if (!selectedSessionId || !sessionCodeId.trim()) return;
    if (selectedSession && !canCheckin(selectedSession)) return;
    checkinMutation.mutate({ session_code_id: sessionCodeId });
  };

  const checkinError = checkinMutation.error
    ? normalizeApiError(checkinMutation.error, "Erreur lors du check-in.")
    : null;

  return (
    <div className="space-y-6">
      <Section
        title="Check-in"
        description="Sélectionnez une session d'aujourd'hui puis entrez le code de session."
      >
        {sessionsQuery.isLoading ? <div className="text-sm text-slate-500">Chargement...</div> : null}
        {sessionsQuery.isError ? <div className="text-sm text-red-600">Erreur lors du chargement.</div> : null}

        {todaysSessions.length > 0 ? (
          <DataTable
            rows={todaysSessions}
            rowKey={(row) => row.id}
            columns={[
              { key: "jour", label: "Date" },
              {
                key: "horaire",
                label: "Horaire",
                render: (row) => `${row.start_time} - ${row.end_time}`,
              },
              { key: "ue_code", label: "UE" },
              { key: "session_type", label: "Type" },
              {
                key: "select",
                label: "",
                className: "text-right",
                render: (row) => (
                  <button
                    className="btn btn-primary btn-sm"
                    onClick={() => openCheckin(row.id)}
                    disabled={!canCheckin(row)}
                  >
                    Choisir
                  </button>
                ),
              },
            ]}
            pageSize={10}
            empty="Aucune session aujourd'hui."
          />
        ) : null}

        {todaysSessions.length === 0 && !sessionsQuery.isLoading ? (
          <EmptyState
            title="Aucune session aujourd'hui"
            description="Vous n'avez pas de session planifiée pour aujourd'hui."
          />
        ) : null}
        <div className="mt-2 text-xs text-slate-500">
          Le check-in est disponible uniquement pendant l'horaire du cours.
        </div>

        <Modal
          open={checkinOpen}
          title="Marquer ma présence"
          description={
            selectedSession
              ? `${selectedSession.ue_code} • ${selectedSession.jour} ${selectedSession.start_time}-${selectedSession.end_time}`
              : undefined
          }
          onClose={() => setCheckinOpen(false)}
          actions={(
            <>
              <button className="btn btn-secondary" onClick={() => setCheckinOpen(false)}>
                Annuler
              </button>
              <button
                className="btn btn-primary"
                onClick={handleCheckin}
                disabled={checkinMutation.isPending}
              >
                {checkinMutation.isPending ? "Validation..." : "Valider"}
              </button>
            </>
          )}
        >
          <FormField label="Code de session">
            <Input
              value={sessionCodeId}
              onChange={(e) => setSessionCodeId(e.target.value)}
              placeholder="Code fourni par le professeur"
            />
          </FormField>
          <div className="mt-2 text-sm text-slate-600">
            {checkinMutation.isSuccess ? "Présence enregistrée." : null}
            {checkinMutation.isError
              ? checkinError?.detail || checkinError?.message || "Erreur lors du check-in."
              : null}
          </div>
        </Modal>
      </Section>
    </div>
  );
}

function formatDate(date: Date) {
  const y = date.getFullYear();
  const m = `${date.getMonth() + 1}`.padStart(2, "0");
  const d = `${date.getDate()}`.padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addDays(date: Date, days: number) {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}
