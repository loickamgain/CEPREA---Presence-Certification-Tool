import React, { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { professorGetSessions, professorMarkManualPresence, SessionOut } from "../../api/professor";
import { Section } from "../../components/ui/Section";
import { FormField } from "../../components/ui/FormField";
import { DataTable } from "../../components/ui/DataTable";
import { Modal } from "../../components/ui/Modal";
import { Button } from "../../components/ui/Button";

export default function ProfessorManualPresencePage() {
  const [studentMat, setStudentMat] = useState("");
  const [selectedSession, setSelectedSession] = useState<SessionOut | null>(null);
  const [clock, setClock] = useState(Date.now());

  const todayStr = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }, []);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["professor", "sessions", "today", todayStr],
    queryFn: () => {
      const start = `${todayStr}T00:00:00`;
      const endDate = new Date();
      endDate.setDate(endDate.getDate() + 1);
      const y = endDate.getFullYear();
      const m = String(endDate.getMonth() + 1).padStart(2, "0");
      const d = String(endDate.getDate()).padStart(2, "0");
      const end = `${y}-${m}-${d}T00:00:00`;
      return professorGetSessions({ start, end });
    },
  });

  const todaySessions = useMemo(
    () => (data ?? []).filter((session) => session.jour === todayStr),
    [data, todayStr]
  );

  const mutation = useMutation({
    mutationFn: professorMarkManualPresence,
    onSuccess: () => {
      refetch();
      setStudentMat("");
      setSelectedSession(null);
    },
  });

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

  const canMarkPresence = (session: SessionOut) => {
    if (session.jour !== todayStr) return false;
    const start = parseTimeToMinutes(session.start_time);
    const end = parseTimeToMinutes(session.end_time);
    if (start == null || end == null) return false;
    return nowMinutes >= start && nowMinutes <= end;
  };

  const openSessionModal = (session: SessionOut) => {
    if (!canMarkPresence(session)) return;
    setStudentMat("");
    setSelectedSession(session);
  };

  const handleSubmit = () => {
    if (!selectedSession) return;
    console.assert(Boolean(selectedSession.id), "[ProfessorManualPresence] sessionId requis");
    console.assert(studentMat.trim().length > 0, "[ProfessorManualPresence] matricule requis");

    mutation.mutate({
      session_id: selectedSession.id,
      payload: {
        student_matricule: studentMat,
        status: "PRESENT",
      },
    });
  };

  return (
    <div className="space-y-6">
      <Section
        title="Présence manuelle"
        description="Lister les sessions du jour et marquer une présence pendant la plage horaire."
      >
        {isLoading ? <div>Chargement...</div> : null}
        {error ? <div className="text-sm text-red-600">Erreur lors du chargement.</div> : null}
        {todaySessions.length === 0 && !isLoading ? (
          <div className="text-sm text-slate-600">Aucune session prévue aujourd'hui.</div>
        ) : null}
        {todaySessions.length > 0 ? (
          <DataTable
            rows={todaySessions}
            columns={[
              {
                key: "ue_code",
                label: "UE",
                render: (row) => (
                  <button
                    className="text-left text-primary hover:underline"
                    onClick={() => openSessionModal(row)}
                    disabled={!canMarkPresence(row)}
                  >
                    {row.ue_code}
                  </button>
                ),
              },
              { key: "jour", label: "Date" },
              {
                key: "horaire",
                label: "Horaire",
                render: (row) => `${row.start_time} - ${row.end_time}`,
              },
              { key: "session_type", label: "Type" },
              {
                key: "actions",
                label: "Actions",
                className: "text-right",
                render: (row) => (
                  <Button
                    variant="primary"
                    size="xs"
                    onClick={() => openSessionModal(row)}
                    disabled={!canMarkPresence(row)}
                  >
                    Marquer présence
                  </Button>
                ),
              },
            ]}
          />
        ) : null}
        <div className="mt-2 text-xs text-slate-500">
          Le marquage est disponible uniquement pendant l'horaire du cours.
        </div>
      </Section>

      <Modal
        open={Boolean(selectedSession)}
        onClose={() => setSelectedSession(null)}
        title="Marquer une présence"
        description={selectedSession ? `Session ${selectedSession.ue_code} • ${selectedSession.start_time} - ${selectedSession.end_time}` : ""}
        actions={(
          <>
            <Button variant="secondary" type="button" onClick={() => setSelectedSession(null)}>
              Annuler
            </Button>
            <Button
              variant="primary"
              type="button"
              onClick={handleSubmit}
              disabled={mutation.isPending || !studentMat.trim()}
            >
              {mutation.isPending ? "Enregistrement..." : "Valider"}
            </Button>
          </>
        )}
      >
        <div className="space-y-3">
          <FormField label="Matricule étudiant">
            <input
              className="w-full"
              value={studentMat}
              onChange={(e) => setStudentMat(e.target.value)}
              placeholder="ex: P123456"
            />
          </FormField>
          <div className="text-sm text-slate-600">
            {mutation.isSuccess ? "Présence enregistrée." : null}
            {mutation.isError ? "Erreur lors de l'enregistrement." : null}
          </div>
        </div>
      </Modal>
    </div>
  );
}
