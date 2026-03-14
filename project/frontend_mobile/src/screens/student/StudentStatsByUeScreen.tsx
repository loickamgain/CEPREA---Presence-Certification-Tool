import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Screen } from "../../components/ui/Screen";
import { Section } from "../../components/ui/Section";
import { InlineMessage } from "../../components/ui/InlineMessage";
import { DateTimeField } from "../../components/ui/DateTimeField";
import { LineChart } from "../../components/ui/LineChart";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { StatCard } from "../../components/ui/StatCard";
import { theme } from "../../theme";
import { useApiQuery } from "../../hooks/useApiQuery";
import {
  studentGetMyUes,
  studentGetStatsByUE,
  studentGetStatsByUEPresenceSeries
} from "../../services/studentService";
import { formatNumber } from "../../utils/format";

const GRANULARITIES = [
  { key: "day", label: "Jour" },
  { key: "week", label: "Semaine" },
  { key: "month", label: "Mois" },
  { key: "academic_year", label: "Année académique" }
] as const;

type Granularity = (typeof GRANULARITIES)[number]["key"];
const DEFAULT_GRANULARITY: Granularity = "day";

export default function StudentStatsByUeScreen() {
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [granularity, setGranularity] = useState<Granularity | null>(DEFAULT_GRANULARITY);
  const [selectedUe, setSelectedUe] = useState<string | null>("ALL");

  const uesQuery = useApiQuery(studentGetMyUes, []);
  const statsQuery = useApiQuery(
    () => studentGetStatsByUE({ start: start || null, end: end || null }),
    [start, end]
  );
  const seriesQuery = useApiQuery(
    () =>
      studentGetStatsByUEPresenceSeries({
        start: start || null,
        end: end || null,
        granularity: granularity ?? DEFAULT_GRANULARITY
      }),
    [start, end, granularity]
  );

  const isLoading = uesQuery.loading || statsQuery.loading || seriesQuery.loading;
  const hasError = Boolean(uesQuery.error || statsQuery.error || seriesQuery.error);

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
        const absNonJust = Number(stat?.heures_abs_non_justifiees ?? 0);
        return {
          ue_code: ue.code,
          ue_intitule: ue.nom,
          heures_inscrites: heuresInscrites,
          heures_suivies: heuresSuivies,
          heures_abs_non_justifiees: absNonJust,
          taux_presence: formatPercent(heuresSuivies, heuresInscrites)
        };
      });
  }, [uesQuery.data, statsQuery.data]);

  const filteredRows = useMemo(() => {
    if (!selectedUe || selectedUe === "ALL") return rows;
    return rows.filter((row) => row.ue_code === selectedUe);
  }, [rows, selectedUe]);

  const filteredSeries = useMemo(() => {
    const series = seriesQuery.data ?? [];
    if (!selectedUe || selectedUe === "ALL") return series;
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
    <Screen>
      <Section title="Statistiques par UE" description="Heures suivies et absences par UE.">
        <View style={styles.filters}>
          <DateTimeField
            label="Début (datetime)"
            value={start}
            onChangeText={setStart}
            mode="datetime"
            placeholder="Sélectionner une date et heure"
          />
          <DateTimeField
            label="Fin (datetime)"
            value={end}
            onChangeText={setEnd}
            mode="datetime"
            placeholder="Sélectionner une date et heure"
          />
        </View>

        <View style={styles.filterBlock}>
          <Text style={styles.filterLabel}>Granularité</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            {GRANULARITIES.map((item) => {
              const active = granularity === item.key;
              return (
                <Pressable
                  key={item.key}
                  onPress={() => setGranularity((prev) => (prev === item.key ? null : item.key))}
                  style={[styles.chip, active ? styles.chipActive : null]}
                >
                  <Text style={[styles.chipText, active ? styles.chipTextActive : null]}>{item.label}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        <View style={styles.filterBlock}>
          <Text style={styles.filterLabel}>UE</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            <Pressable
              onPress={() => setSelectedUe((prev) => (prev === "ALL" ? null : "ALL"))}
              style={[styles.chip, selectedUe === "ALL" ? styles.chipActive : null]}
            >
              <Text style={[styles.chipText, selectedUe === "ALL" ? styles.chipTextActive : null]}>Toutes</Text>
            </Pressable>
            {(uesQuery.data ?? []).map((ue) => {
              const active = selectedUe === ue.code;
              return (
                <Pressable
                  key={ue.code}
                  onPress={() => setSelectedUe((prev) => (prev === ue.code ? null : ue.code))}
                  style={[styles.chip, active ? styles.chipActive : null]}
                >
                  <Text style={[styles.chipText, active ? styles.chipTextActive : null]}>{ue.code}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {isLoading ? <Text style={styles.info}>Chargement...</Text> : null}
        {hasError ? <InlineMessage variant="error" message="Erreur lors du chargement." /> : null}
        {filteredRows.length === 0 && !isLoading && !hasError ? (
          <Text style={styles.info}>Aucune UE assignée.</Text>
        ) : null}

        <View style={styles.metrics}>
          <StatCard label="Heures prévues" value={formatNumber(totals.planned)} />
          <StatCard label="Heures suivies" value={formatNumber(totals.attended)} />
          <StatCard label="Absences non justifiées" value={formatNumber(totals.absNonJust)} />
          <StatCard label="Taux présence" value={totals.attendanceRate} />
        </View>

        <View style={styles.rows}>
          {filteredRows.map((row) => (
            <Card key={row.ue_code} style={styles.rowCard}>
              <View style={styles.rowHeader}>
                <Text style={styles.rowTitle}>{row.ue_code}</Text>
                <Badge label={row.taux_presence} variant="neutral" />
              </View>
              <Text style={styles.rowSubtitle}>{row.ue_intitule}</Text>
              <View style={styles.rowStats}>
                <Text style={styles.rowStat}>Heures prévues: {formatNumber(row.heures_inscrites)}</Text>
                <Text style={styles.rowStat}>Heures suivies: {formatNumber(row.heures_suivies)}</Text>
                <Text style={styles.rowStat}>Absences non justifiées: {formatNumber(row.heures_abs_non_justifiees)}</Text>
              </View>
            </Card>
          ))}
        </View>
      </Section>

      <Section title="Présences par statut" description="Répartition par période sélectionnée.">
        {filteredSeries.length > 0 && !hasError ? (
          <View style={styles.seriesGrid}>
            {filteredSeries.map((serie) => (
              <Card key={serie.ue_code} style={styles.seriesCard}>
                <Text style={styles.seriesTitle}>{serie.ue_code}</Text>
                <Text style={styles.seriesSubtitle}>{serie.ue_intitule ?? "UE sans intitulé"}</Text>
                {serie.points.length === 0 ? (
                  <Text style={styles.info}>Aucune donnée sur la période.</Text>
                ) : (
                  <LineChart
                    series={[
                      { key: "present", color: theme.colors.primary, data: serie.points.map((p) => p.present) },
                      { key: "excuse", color: theme.colors.accent, data: serie.points.map((p) => p.excuse_parallele) },
                      { key: "absJust", color: theme.colors.info, data: serie.points.map((p) => p.absence_justifiee) },
                      { key: "absNonJust", color: theme.colors.danger, data: serie.points.map((p) => p.absence_non_justifiee) }
                    ]}
                  />
                )}
                <View style={styles.legend}>
                  <LegendItem label="Présents" color={theme.colors.primary} />
                  <LegendItem label="Excusés" color={theme.colors.accent} />
                  <LegendItem label="Abs. justifiées" color={theme.colors.info} />
                  <LegendItem label="Abs. non justifiées" color={theme.colors.danger} />
                </View>
              </Card>
            ))}
          </View>
        ) : (
          <Text style={styles.info}>{hasError ? "Impossible d'afficher les courbes." : "Aucune donnée à afficher."}</Text>
        )}
      </Section>

      <Button label="Actualiser" variant="secondary" onPress={() => {
        void uesQuery.reload();
        void statsQuery.reload();
        void seriesQuery.reload();
      }} />
    </Screen>
  );
}

function LegendItem({ label, color }: { label: string; color: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text style={styles.legendLabel}>{label}</Text>
    </View>
  );
}

function formatPercent(value: number, total: number) {
  if (!total || total <= 0) return "0%";
  const pct = Math.round((value / total) * 1000) / 10;
  return `${pct}%`;
}

const styles = StyleSheet.create({
  filters: { gap: theme.spacing.sm },
  filterBlock: { gap: 8, marginTop: theme.spacing.sm },
  filterLabel: { fontFamily: theme.typography.bodySemiBold, fontSize: 12, color: theme.colors.muted },
  chipRow: { gap: 8 },
  chip: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 999,
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: theme.colors.surface
  },
  chipActive: {
    borderColor: theme.colors.primary,
    backgroundColor: "rgba(15, 118, 110, 0.12)"
  },
  chipText: {
    fontFamily: theme.typography.bodySemiBold,
    fontSize: 12,
    color: theme.colors.text
  },
  chipTextActive: { color: theme.colors.primary },
  info: { fontFamily: theme.typography.body, fontSize: 12, color: theme.colors.muted },
  metrics: { gap: theme.spacing.sm, marginTop: theme.spacing.sm },
  rows: { gap: theme.spacing.sm, marginTop: theme.spacing.sm },
  rowCard: { gap: 8 },
  rowHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  rowTitle: { fontFamily: theme.typography.displayBold, fontSize: 16, color: theme.colors.text },
  rowSubtitle: { fontFamily: theme.typography.body, fontSize: 12, color: theme.colors.muted },
  rowStats: { gap: 4 },
  rowStat: { fontFamily: theme.typography.body, fontSize: 12, color: theme.colors.text },
  seriesGrid: { gap: theme.spacing.md },
  seriesCard: { gap: 8 },
  seriesTitle: { fontFamily: theme.typography.bodySemiBold, fontSize: 14, color: theme.colors.text },
  seriesSubtitle: { fontFamily: theme.typography.body, fontSize: 12, color: theme.colors.muted },
  legend: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  legendDot: { width: 8, height: 8, borderRadius: 999 },
  legendLabel: { fontFamily: theme.typography.body, fontSize: 11, color: theme.colors.muted }
});
