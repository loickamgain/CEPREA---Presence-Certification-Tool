import React from "react";
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const COLORS = {
  suivies: "#16a34a",
  excusees: "#f59e0b",
  absJust: "#0ea5e9",
  absNonJust: "#ef4444",
  inscrites: "#1f2937",
};

export type HoursBreakdown = {
  heures_suivies: number;
  heures_excusees_parallele: number;
  heures_abs_justifiees: number;
  heures_abs_non_justifiees: number;
};

export function HoursBreakdownChart({
  data,
  height = 260,
  title,
}: {
  data: HoursBreakdown;
  height?: number;
  title?: string;
}) {
  const pieData = [
    { name: "Suivies", value: data.heures_suivies, color: COLORS.suivies },
    { name: "Excusées", value: data.heures_excusees_parallele, color: COLORS.excusees },
    { name: "Abs. justifiées", value: data.heures_abs_justifiees, color: COLORS.absJust },
    { name: "Abs. non justifiées", value: data.heures_abs_non_justifiees, color: COLORS.absNonJust },
  ];

  return (
    <div className="surface-card p-4">
      {title ? <div className="mb-3 text-sm font-semibold text-slate-700">{title}</div> : null}
      <div style={{ width: "100%", height }}>
        <ResponsiveContainer>
          <PieChart>
            <Pie
              data={pieData}
              dataKey="value"
              nameKey="name"
              innerRadius={48}
              outerRadius={86}
              paddingAngle={4}
            >
              {pieData.map((entry) => (
                <Cell key={entry.name} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip
              formatter={(value?: number | string) => [Number(value ?? 0).toFixed(2), "heures"]}
              contentStyle={{ borderRadius: 10 }}
            />
            <Legend verticalAlign="bottom" height={36} />
          </PieChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export type StackedHoursRow = {
  label: string;
  detail?: string;
  heures_inscrites?: number;
  heures_suivies: number;
  heures_excusees_parallele: number;
  heures_abs_justifiees: number;
  heures_abs_non_justifiees: number;
};

export function StackedHoursChart({
  rows,
  height = 320,
  title,
  showInscritesLine = true,
}: {
  rows: StackedHoursRow[];
  height?: number;
  title?: string;
  showInscritesLine?: boolean;
}) {
  return (
    <div className="surface-card p-4">
      {title ? <div className="mb-3 text-sm font-semibold text-slate-700">{title}</div> : null}
      <div style={{ width: "100%", height }}>
        <ResponsiveContainer>
          <ComposedChart data={rows} margin={{ top: 8, right: 24, left: 8, bottom: 12 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="label" tick={{ fontSize: 11 }} interval={0} angle={-20} height={60} />
            <YAxis />
            <Tooltip
              content={({ active, payload, label }) => {
                if (!active || !payload || payload.length === 0) return null;
                const detail = payload[0]?.payload?.detail;
                return (
                  <div className="surface-card p-2 text-xs">
                    <div className="text-slate-600">{label}</div>
                    {detail ? <div className="text-slate-500">{detail}</div> : null}
                    <div className="mt-1 text-slate-900">Suivies: {Number(payload.find((p) => p.dataKey === "heures_suivies")?.value ?? 0).toFixed(2)}</div>
                    <div className="text-slate-900">Excusées: {Number(payload.find((p) => p.dataKey === "heures_excusees_parallele")?.value ?? 0).toFixed(2)}</div>
                    <div className="text-slate-900">Abs. justifiées: {Number(payload.find((p) => p.dataKey === "heures_abs_justifiees")?.value ?? 0).toFixed(2)}</div>
                    <div className="text-slate-900">Abs. non justifiées: {Number(payload.find((p) => p.dataKey === "heures_abs_non_justifiees")?.value ?? 0).toFixed(2)}</div>
                    {showInscritesLine ? (
                      <div className="text-slate-900">Inscrites: {Number(payload.find((p) => p.dataKey === "heures_inscrites")?.value ?? 0).toFixed(2)}</div>
                    ) : null}
                  </div>
                );
              }}
            />
            <Legend />
            <Bar dataKey="heures_suivies" stackId="a" fill={COLORS.suivies} name="Heures suivies" />
            <Bar dataKey="heures_excusees_parallele" stackId="a" fill={COLORS.excusees} name="Heures excusées" />
            <Bar dataKey="heures_abs_justifiees" stackId="a" fill={COLORS.absJust} name="Abs. justifiées" />
            <Bar dataKey="heures_abs_non_justifiees" stackId="a" fill={COLORS.absNonJust} name="Abs. non justifiées" />
            {showInscritesLine ? (
              <Line type="monotone" dataKey="heures_inscrites" stroke={COLORS.inscrites} strokeWidth={2} name="Heures inscrites" />
            ) : null}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
