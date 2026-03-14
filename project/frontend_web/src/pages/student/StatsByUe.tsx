import React, { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  studentGetMyUEs,
  studentGetStatsByUE,
  studentGetStatsByUEPresenceSeries,
} from "../../api/student";
import { Section } from "../../components/ui/Section";
import { DataTable } from "../../components/ui/DataTable";
import { FormField } from "../../components/ui/FormField";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export default function StudentStatsByUePage() {
  const [start, setStart] = useState<string>("");
  const [end, setEnd] = useState<string>("");
  const [granularity, setGranularity] = useState<"day" | "week" | "month" | "academic_year">("day");
  const [selectedUe, setSelectedUe] = useState<string>("ALL");

  const uesQuery = useQuery({
    queryKey: ["student", "ues", "mine"],
    queryFn: studentGetMyUEs,
  });

  const statsQuery = useQuery({
    queryKey: ["student", "stats", "by-ue", start, end],
    // Pass empty filters as null for a broader default.
    queryFn: () => studentGetStatsByUE({ start: start || null, end: end || null }),
  });

  const seriesQuery = useQuery({
    queryKey: ["student", "stats", "by-ue", "series", start, end, granularity],
    queryFn: () =>
      studentGetStatsByUEPresenceSeries({
        start: start || null,
        end: end || null,
        granularity,
      }),
  });

  const isLoading = uesQuery.isLoading || statsQuery.isLoading || seriesQuery.isLoading;
  const error = uesQuery.error || statsQuery.error || seriesQuery.error;
  const hasError = Boolean(error);

  const rows = useMemo(() => {
    const ues = uesQuery.data ?? [];
    const stats = statsQuery.data ?? [];
    const statsByCode = new Map(stats.map((stat) => [stat.ue_code, stat]));

    return [...ues]
      .sort((a, b) => a.code.localeCompare(b.code))
      .map((ue) => {
        const stat = statsByCode.get(ue.code);
        const heuresInscrites = Number(stat?.heures_inscrites ?? 0);
        const heuresSuivies = Number(stat?.heures_suivies ?? 0);
        return {
          ue_code: ue.code,
          ue_intitule: ue.nom,
          heures_inscrites: heuresInscrites,
          heures_suivies: heuresSuivies,
          heures_abs_non_justifiees: Number(stat?.heures_abs_non_justifiees ?? 0),
          taux_presence: formatPercent(heuresSuivies, heuresInscrites),
        };
      });
  }, [uesQuery.data, statsQuery.data]);

  const filteredRows = useMemo(() => {
    if (selectedUe === "ALL") return rows;
    return rows.filter((row) => row.ue_code === selectedUe);
  }, [rows, selectedUe]);

  const filteredSeries = useMemo(() => {
    const series = seriesQuery.data ?? [];
    if (selectedUe === "ALL") return series;
    return series.filter((serie) => serie.ue_code === selectedUe);
  }, [seriesQuery.data, selectedUe]);

  const totals = useMemo(() => {
    const planned = filteredRows.reduce((acc, row) => acc + Number(row.heures_inscrites ?? 0), 0);
    const attended = filteredRows.reduce((acc, row) => acc + Number(row.heures_suivies ?? 0), 0);
    const absNonJust = filteredRows.reduce((acc, row) => acc + Number(row.heures_abs_non_justifiees ?? 0), 0);
    return {
      planned,
      attended,
      absNonJust,
      attendanceRate: formatPercent(attended, planned),
    };
  }, [filteredRows]);

  return (
    <div className="space-y-6">
      <Section title="Statistiques par UE" description="Heures suivies / absences par UE.">
        <div className="mb-4 grid gap-4 sm:grid-cols-4">
          <FormField label="Début (datetime)">
            <input
              type="datetime-local"
              className="w-full"
              value={start}
              onChange={(e) => setStart(e.target.value)}
            />
          </FormField>
          <FormField label="Fin (datetime)">
            <input
              type="datetime-local"
              className="w-full"
              value={end}
              onChange={(e) => setEnd(e.target.value)}
            />
          </FormField>
          <FormField label="Granularité">
            <select
              className="w-full"
              value={granularity}
              onChange={(e) => setGranularity(e.target.value as "day" | "week" | "month" | "academic_year")}
            >
              <option value="day">Jour</option>
              <option value="week">Semaine</option>
              <option value="month">Mois</option>
              <option value="academic_year">Année académique</option>
            </select>
          </FormField>
          <FormField label="UE">
            <select
              className="w-full"
              value={selectedUe}
              onChange={(e) => setSelectedUe(e.target.value)}
            >
              <option value="ALL">Toutes les UE</option>
              {(uesQuery.data ?? []).map((ue) => (
                <option key={ue.code} value={ue.code}>
                  {ue.code} — {ue.nom}
                </option>
              ))}
            </select>
          </FormField>
        </div>

        <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard label="Heures prévues" value={totals.planned.toFixed(2)} />
          <MetricCard label="Heures suivies" value={totals.attended.toFixed(2)} />
          <MetricCard label="Absences non justifiées" value={totals.absNonJust.toFixed(2)} />
          <MetricCard label="Taux de présence" value={totals.attendanceRate} />
        </div>

        {isLoading ? <div>Chargement...</div> : null}
        {hasError ? (
          <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            Erreur lors du chargement.
          </div>
        ) : null}
        {filteredRows.length === 0 && !isLoading && !hasError ? (
          <div className="text-sm text-slate-600">Aucune UE assignée.</div>
        ) : null}
        {filteredRows.length > 0 && !hasError ? (
          <DataTable
            rows={filteredRows}
            columns={[
              { key: "ue_code", label: "UE" },
              { key: "ue_intitule", label: "Intitulé" },
              { key: "heures_inscrites", label: "Heures prévues" },
              { key: "heures_suivies", label: "Heures suivies" },
              { key: "heures_abs_non_justifiees", label: "Absences non justifiées" },
              { key: "taux_presence", label: "Taux présence" },
            ]}
          />
        ) : null}
      </Section>

      <Section
        title="Présences par statut"
        description="Répartition des statuts de présence pour la période sélectionnée."
      >
        {filteredSeries.length > 0 && !hasError ? (
          <div className="grid gap-6 lg:grid-cols-2">
            {filteredSeries.map((serie) => (
              <div key={serie.ue_code} className="surface-card p-4">
                <div className="card-header">
                  <div>
                    <div className="card-title">{serie.ue_code}</div>
                    <div className="card-description">{serie.ue_intitule ?? "UE sans intitulé"}</div>
                  </div>
                </div>
                <div className="mt-4 h-64">
                  {serie.points.length === 0 ? (
                    <div className="text-sm text-slate-500">Aucune donnée sur la période.</div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={serie.points}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="date" tickFormatter={(value) => formatBucketLabel(String(value), granularity)} />
                        <YAxis allowDecimals={false} />
                        <Tooltip content={({ active, payload, label }) => (
                          <PresenceTooltip
                            active={active}
                            payload={payload}
                            label={String(label)}
                            granularity={granularity}
                          />
                        )} />
                        <Legend />
                        <Line
                          type="monotone"
                          dataKey="present"
                          name="Présents"
                          stroke="var(--primary)"
                          strokeWidth={2}
                          dot={false}
                        />
                        <Line
                          type="monotone"
                          dataKey="excuse_parallele"
                          name="Excusés"
                          stroke="#f59e0b"
                          strokeWidth={2}
                          dot={false}
                        />
                        <Line
                          type="monotone"
                          dataKey="absence_justifiee"
                          name="Abs. justifiées"
                          stroke="#0ea5e9"
                          strokeWidth={2}
                          dot={false}
                        />
                        <Line
                          type="monotone"
                          dataKey="absence_non_justifiee"
                          name="Abs. non justifiées"
                          stroke="#ef4444"
                          strokeWidth={2}
                          dot={false}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-sm text-slate-600">
            {hasError ? "Impossible d'afficher les courbes pour le moment." : "Aucune donnée à afficher."}
          </div>
        )}
      </Section>
    </div>
  );
}

function formatBucketLabel(rawDate: string, granularity: "day" | "week" | "month" | "academic_year") {
  const [y, m = "01", d = "01"] = rawDate.split("-");
  const year = Number(y);
  const month = Number(m);
  const day = Number(d);
  if (!year || !month || !day) return rawDate;

  const pad = (val: number) => `${val}`.padStart(2, "0");

  if (granularity === "month") {
    return `${pad(month)}/${year}`;
  }
  if (granularity === "academic_year") {
    const startYear = month >= 9 ? year : year - 1;
    const endYear = startYear + 1;
    return `Année ${startYear}-${String(endYear).slice(-2)}`;
  }
  if (granularity === "week") {
    return `Semaine du ${pad(day)}/${pad(month)}/${year}`;
  }
  return `${pad(day)}/${pad(month)}/${year}`;
}

function formatPercent(value: number, total: number) {
  if (!total || total <= 0) return "0%";
  const pct = Math.round((value / total) * 1000) / 10;
  return `${pct}%`;
}

function PresenceTooltip({
  active,
  payload,
  label,
  granularity,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ dataKey?: string; value?: number }>;
  label: string;
  granularity: "day" | "week" | "month" | "academic_year";
}) {
  if (!active || !payload || payload.length === 0) return null;
  const present = Number(payload.find((item) => item.dataKey === "present")?.value ?? 0);
  const excuse = Number(payload.find((item) => item.dataKey === "excuse_parallele")?.value ?? 0);
  const absJust = Number(payload.find((item) => item.dataKey === "absence_justifiee")?.value ?? 0);
  const absNonJust = Number(payload.find((item) => item.dataKey === "absence_non_justifiee")?.value ?? 0);
  const total = present + excuse + absJust + absNonJust;

  return (
    <div className="surface-card p-2 text-xs">
      <div className="text-slate-600">{formatBucketLabel(label, granularity)}</div>
      <div className="mt-1 text-slate-900">Présents: {present}</div>
      <div className="text-slate-900">Excusés: {excuse}</div>
      <div className="text-slate-900">Abs. justifiées: {absJust}</div>
      <div className="text-slate-900">Abs. non justifiées: {absNonJust}</div>
      <div className="text-slate-900">Taux présence: {formatPercent(present, total)}</div>
    </div>
  );
}

function MetricCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="surface-card p-4">
      <div className="text-xs uppercase tracking-wide text-slate-500">{label}</div>
      <div className="mt-2 text-2xl font-semibold text-slate-900">{value}</div>
    </div>
  );
}
