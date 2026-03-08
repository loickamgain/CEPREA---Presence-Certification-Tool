import React, { useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { BookOpen, CheckCircle2, XCircle } from "lucide-react";
import { normalizeApiError } from "../../api/http";
import { studentCheckin, studentGetMyUEs, studentGetPresences, studentGetSessions } from "../../api/student";
import { DataTable } from "../../components/ui/DataTable";
import { EmptyState } from "../../components/ui/EmptyState";
import { FormField } from "../../components/ui/FormField";
import { Input } from "../../components/ui/Input";
import { Modal } from "../../components/ui/Modal";

export default function StudentSessionsPage() {
  const today = new Date();
  const [startDate, setStartDate] = useState(() => formatDate(today));
  const [endDate, setEndDate] = useState(() => formatDate(addDays(today, 365)));
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [checkinOpen, setCheckinOpen] = useState(false);
  const [checkinSession, setCheckinSession] = useState<{
    id: string;
    ue_code: string;
    jour: string;
    start_time: string;
    end_time: string;
  } | null>(null);
  const [sessionCodeId, setSessionCodeId] = useState("");

  const { data: myUes } = useQuery({
    queryKey: ["student", "ues", "my"],
    queryFn: studentGetMyUEs,
  });

  const { data: presences } = useQuery({
    queryKey: ["student", "presences", "all"],
    queryFn: () => studentGetPresences(),
  });

  const checkinMutation = useMutation({
    mutationFn: studentCheckin,
    onSuccess: () => {
      setSessionCodeId("");
      setCheckinOpen(false);
    },
  });

  const sessionsQuery = useQuery({
    queryKey: ["student", "sessions", startDate, endDate],
    queryFn: () =>
      studentGetSessions({
        start: startDate ? toDateTime(startDate, "00:00") : null,
        end: endDate ? toDateTime(endDate, "23:59") : null,
      }),
  });

  const totalCourses = myUes?.length ?? 0;
  const totalPresences = presences?.length ?? 0;
  const totalAbsences = (presences ?? []).filter((p) =>
    String(p.status || "").toUpperCase().includes("ABSENCE")
  ).length;

  const sessionsFiltered = useMemo(() => {
    const sessions = sessionsQuery.data ?? [];
    const startMinutes = parseTimeToMinutes(startTime);
    const endMinutes = parseTimeToMinutes(endTime);

    return [...sessions]
      .filter((session) => {
        if (startMinutes === null && endMinutes === null) return true;
        const sessionStart = parseTimeToMinutes(session.start_time);
        const sessionEnd = parseTimeToMinutes(session.end_time);
        if (sessionStart === null || sessionEnd === null) return true;
        if (startMinutes !== null && sessionStart < startMinutes) return false;
        if (endMinutes !== null && sessionEnd > endMinutes) return false;
        return true;
      })
      .sort((a, b) => {
        const aDate = new Date(`${a.jour}T${a.start_time}`);
        const bDate = new Date(`${b.jour}T${b.start_time}`);
        return aDate.getTime() - bDate.getTime();
      });
  }, [sessionsQuery.data, startTime, endTime]);

  const openCheckin = (session: {
    id: string;
    ue_code: string;
    jour: string;
    start_time: string;
    end_time: string;
  }) => {
    setCheckinSession(session);
    setSessionCodeId("");
    setCheckinOpen(true);
  };

  const handleCheckin = () => {
    console.assert(sessionCodeId.trim().length > 0, "[StudentSessions] sessionCodeId requis");
    if (!sessionCodeId.trim()) return;
    checkinMutation.mutate({ session_code_id: sessionCodeId.trim() });
  };

  const checkinError = checkinMutation.error
    ? normalizeApiError(checkinMutation.error, "Erreur lors du check-in.")
    : null;

  return (
    <div className="space-y-8">
      <div className="surface-card p-6">
        <div className="text-base font-semibold">Statistiques</div>
        <div className="mt-4 space-y-3 text-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-slate-600">
              <BookOpen size={16} />
              Cours suivis
            </div>
            <span className="rounded-xl bg-slate-100 px-3 py-1 text-sm font-semibold text-slate-800">
              {totalCourses}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-slate-600">
              <CheckCircle2 size={16} />
              Présences totales
            </div>
            <span className="rounded-xl bg-emerald-50 px-3 py-1 text-sm font-semibold text-emerald-700">
              {totalPresences}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-slate-600">
              <XCircle size={16} />
              Absences totales
            </div>
            <span className="rounded-xl bg-rose-50 px-3 py-1 text-sm font-semibold text-rose-700">
              {totalAbsences}
            </span>
          </div>
        </div>
      </div>

      <div className="surface-card p-6 space-y-4">
        <div className="text-base font-semibold">Mes sessions</div>
        <div className="grid gap-4 md:grid-cols-4">
          <div>
            <div className="text-xs font-semibold text-slate-500">Date de début</div>
            <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </div>
          <div>
            <div className="text-xs font-semibold text-slate-500">Date de fin</div>
            <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </div>
          <div>
            <div className="text-xs font-semibold text-slate-500">Heure min</div>
            <Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
          </div>
          <div>
            <div className="text-xs font-semibold text-slate-500">Heure max</div>
            <Input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
          </div>
        </div>

        {sessionsQuery.isLoading ? <div className="text-sm text-slate-500">Chargement...</div> : null}
        {sessionsQuery.isError ? <div className="text-sm text-red-600">Erreur lors du chargement.</div> : null}

        {sessionsFiltered.length > 0 ? (
          <DataTable
            rows={sessionsFiltered}
            rowKey={(row) => row.id}
            pageSize={10}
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
                key: "actions",
                label: "",
                className: "text-right",
                render: (row) => (
                  <button
                    className="btn btn-primary btn-xs"
                    onClick={() => openCheckin(row)}
                  >
                    Marquer sa présence
                  </button>
                ),
              },
            ]}
            empty="Aucune session trouvée."
          />
        ) : null}

        {sessionsFiltered.length === 0 && !sessionsQuery.isLoading ? (
          <EmptyState
            title="Aucune session"
            description="Aucune session ne correspond à vos filtres."
            icon={<BookOpen size={22} />}
          />
        ) : null}
      </div>

      <Modal
        open={checkinOpen}
        title="Marquer ma présence"
        description={
          checkinSession
            ? `${checkinSession.ue_code} • ${checkinSession.jour} ${checkinSession.start_time}-${checkinSession.end_time}`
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

function toDateTime(dateStr: string, timeStr: string) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const [hh, mm] = timeStr.split(":").map(Number);
  return new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0, 0);
}

function parseTimeToMinutes(timeValue?: string | null) {
  if (!timeValue) return null;
  const [hh, mm] = timeValue.split(":").map(Number);
  if (Number.isNaN(hh) || Number.isNaN(mm)) return null;
  return hh * 60 + mm;
}
