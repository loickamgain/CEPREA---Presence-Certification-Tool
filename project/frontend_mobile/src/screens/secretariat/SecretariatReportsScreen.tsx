import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Screen } from "../../components/ui/Screen";
import { Section } from "../../components/ui/Section";
import { InlineMessage } from "../../components/ui/InlineMessage";
import { EmptyState } from "../../components/ui/EmptyState";
import { ListItem } from "../../components/ui/ListItem";
import { Button } from "../../components/ui/Button";
import { TextField } from "../../components/ui/TextField";
import { DateTimeField } from "../../components/ui/DateTimeField";
import { StatCard } from "../../components/ui/StatCard";
import { theme } from "../../theme";
import { useApiQuery } from "../../hooks/useApiQuery";
import {
  secretariatListReportsHistory,
  secretariatReportGlobal,
  secretariatReportStudent,
  secretariatReportGlobalByUe,
  secretariatReportGlobalByBloc,
  secretariatReportGlobalByProfessor,
  secretariatReportStudentByUe,
  secretariatReportStudentByProfessor,
  secretariatReportStudentByBloc,
  secretariatExportGlobalCsv,
  secretariatExportStudentCsv,
  secretariatExportGlobalPdf,
  secretariatExportStudentPdf,
} from "../../services/secretariatService";
import { formatDateTime, formatNumber } from "../../utils/format";
import { getApiErrorMessage } from "../../utils/apiError";
import type {
  ReportOut,
  GlobalUeStats,
  GlobalBlocStats,
  GlobalProfessorStats,
  StudentUeStatsForSecretariat,
  StudentProfessorStatsForSecretariat,
  StudentBlocStatsForSecretariat,
} from "../../types/secretariat";

type GlobalFormValues = {
  start: string;
  end: string;
};

type StudentFormValues = {
  matricule: string;
  start: string;
  end: string;
};

type ScopeMode = "global" | "student";
type DetailMode =
  | "global-ue"
  | "global-bloc"
  | "global-prof"
  | "student-ue"
  | "student-prof"
  | "student-bloc";

const BASE64_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

export default function SecretariatReportsScreen() {
  const historyQuery = useApiQuery(secretariatListReportsHistory, []);

  const [scopeMode, setScopeMode] = useState<ScopeMode>("global");
  const [detailMode, setDetailMode] = useState<DetailMode>("global-ue");

  const [globalReport, setGlobalReport] = useState<ReportOut | null>(null);
  const [studentReport, setStudentReport] = useState<ReportOut | null>(null);
  const [globalByUe, setGlobalByUe] = useState<GlobalUeStats[]>([]);
  const [globalByBloc, setGlobalByBloc] = useState<GlobalBlocStats[]>([]);
  const [globalByProfessor, setGlobalByProfessor] = useState<GlobalProfessorStats[]>([]);
  const [studentByUe, setStudentByUe] = useState<StudentUeStatsForSecretariat[]>([]);
  const [studentByProfessor, setStudentByProfessor] = useState<StudentProfessorStatsForSecretariat[]>([]);
  const [studentByBloc, setStudentByBloc] = useState<StudentBlocStatsForSecretariat[]>([]);

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [message, setMessage] = useState<{ variant: "error" | "success"; text: string } | null>(null);

  const globalForm = useForm<GlobalFormValues>({
    defaultValues: { start: "", end: "" },
  });
  const studentForm = useForm<StudentFormValues>({
    defaultValues: { matricule: "", start: "", end: "" },
  });

  const currentReport = scopeMode === "global" ? globalReport : studentReport;

  const detailRows = useMemo(() => {
    if (detailMode === "global-ue") {
      return globalByUe.map((row) => ({
        id: `g-ue-${row.ue_code}`,
        title: `${row.ue_code} ${row.ue_intitule ? `- ${row.ue_intitule}` : ""}`.trim(),
        subtitle: `Bloc: ${row.bloc ?? "-"} | Prevues: ${formatNumber(row.heures_inscrites)} | Suivies: ${formatNumber(row.heures_suivies)}`,
        meta: `Abs non justifiees: ${formatNumber(row.heures_abs_non_justifiees)}`,
      }));
    }
    if (detailMode === "global-bloc") {
      return globalByBloc.map((row) => ({
        id: `g-bloc-${row.bloc}`,
        title: `Bloc ${row.bloc}`,
        subtitle: `Prevues: ${formatNumber(row.heures_inscrites)} | Suivies: ${formatNumber(row.heures_suivies)}`,
        meta: `Abs non justifiees: ${formatNumber(row.heures_abs_non_justifiees)}`,
      }));
    }
    if (detailMode === "global-prof") {
      return globalByProfessor.map((row) => ({
        id: `g-prof-${row.prof_matricule}`,
        title: `${row.prof_prenom ?? ""} ${row.prof_nom ?? ""}`.trim() || row.prof_matricule,
        subtitle: `Matricule: ${row.prof_matricule} | Prevues: ${formatNumber(row.heures_inscrites)}`,
        meta: `Suivies: ${formatNumber(row.heures_suivies)} | Abs non justifiees: ${formatNumber(row.heures_abs_non_justifiees)}`,
      }));
    }
    if (detailMode === "student-ue") {
      return studentByUe.map((row) => ({
        id: `s-ue-${row.student_matricule}-${row.ue_code}`,
        title: `${row.ue_code} ${row.ue_intitule ? `- ${row.ue_intitule}` : ""}`.trim(),
        subtitle: `Etudiant: ${row.student_matricule} | Prevues: ${formatNumber(row.heures_inscrites)} | Suivies: ${formatNumber(row.heures_suivies)}`,
        meta: `Abs non justifiees: ${formatNumber(row.heures_abs_non_justifiees)}`,
      }));
    }
    if (detailMode === "student-prof") {
      return studentByProfessor.map((row) => ({
        id: `s-prof-${row.student_matricule}-${row.prof_matricule}`,
        title: `${row.prof_prenom ?? ""} ${row.prof_nom ?? ""}`.trim() || row.prof_matricule,
        subtitle: `Etudiant: ${row.student_matricule} | Prevues: ${formatNumber(row.heures_inscrites)} | Suivies: ${formatNumber(row.heures_suivies)}`,
        meta: `Abs non justifiees: ${formatNumber(row.heures_abs_non_justifiees)}`,
      }));
    }
    return studentByBloc.map((row) => ({
      id: `s-bloc-${row.student_matricule}-${row.bloc}`,
      title: `Bloc ${row.bloc}`,
      subtitle: `Etudiant: ${row.student_matricule} | Prevues: ${formatNumber(row.heures_inscrites)} | Suivies: ${formatNumber(row.heures_suivies)}`,
      meta: `Abs non justifiees: ${formatNumber(row.heures_abs_non_justifiees)}`,
    }));
  }, [detailMode, globalByBloc, globalByProfessor, globalByUe, studentByBloc, studentByProfessor, studentByUe]);

  const reportMetrics = useMemo(() => {
    const report = currentReport;
    if (!report) return null;
    const planned = Number(report.heures_inscrites ?? 0);
    const attended = Number(report.heures_suivies ?? 0);
    const excused = Number(report.heures_excusees_parallele ?? 0);
    const absNonJust = Number(report.heures_abs_non_justifiees ?? 0);
    const rate = planned > 0 ? `${Math.round((attended / planned) * 1000) / 10}%` : "0%";
    return { planned, attended, excused, absNonJust, rate };
  }, [currentReport]);

  const runAction = async (key: string, fn: () => Promise<void>) => {
    try {
      setBusyAction(key);
      setMessage(null);
      await fn();
    } catch (err) {
      setMessage({ variant: "error", text: getApiErrorMessage(err, "Action impossible.") });
    } finally {
      setBusyAction(null);
    }
  };

  const handleGenerateGlobal = globalForm.handleSubmit((values) =>
    runAction("generate-global", async () => {
      const report = await secretariatReportGlobal(values.start.trim(), values.end.trim());
      setGlobalReport(report);
      setScopeMode("global");
      setMessage({ variant: "success", text: "Rapport global genere." });
      await historyQuery.reload();
    })
  );

  const handleGenerateStudent = studentForm.handleSubmit((values) =>
    runAction("generate-student", async () => {
      const report = await secretariatReportStudent(values.matricule.trim(), values.start.trim(), values.end.trim());
      setStudentReport(report);
      setScopeMode("student");
      setMessage({ variant: "success", text: "Rapport etudiant genere." });
      await historyQuery.reload();
    })
  );

  const handleLoadGlobalDetails = globalForm.handleSubmit((values) =>
    runAction(`detail-${detailMode}`, async () => {
      const start = values.start.trim();
      const end = values.end.trim();
      if (detailMode === "global-ue") {
        setGlobalByUe(await secretariatReportGlobalByUe(start, end));
      } else if (detailMode === "global-bloc") {
        setGlobalByBloc(await secretariatReportGlobalByBloc(start, end));
      } else if (detailMode === "global-prof") {
        setGlobalByProfessor(await secretariatReportGlobalByProfessor(start, end));
      }
      setMessage({ variant: "success", text: "Details globaux mis a jour." });
    })
  );

  const handleLoadStudentDetails = studentForm.handleSubmit((values) =>
    runAction(`detail-${detailMode}`, async () => {
      const mat = values.matricule.trim();
      const start = values.start.trim();
      const end = values.end.trim();
      if (detailMode === "student-ue") {
        setStudentByUe(await secretariatReportStudentByUe(mat, start, end));
      } else if (detailMode === "student-prof") {
        setStudentByProfessor(await secretariatReportStudentByProfessor(mat, start, end));
      } else if (detailMode === "student-bloc") {
        setStudentByBloc(await secretariatReportStudentByBloc(mat, start, end));
      }
      setMessage({ variant: "success", text: "Details etudiant mis a jour." });
    })
  );

  const handleExportGlobalCsv = globalForm.handleSubmit((values) =>
    runAction("export-global-csv", async () => {
      const csv = await secretariatExportGlobalCsv(values.start.trim(), values.end.trim());
      const lines = csv.split("\n").filter(Boolean).length;
      setMessage({ variant: "success", text: `CSV global genere (${lines} lignes).` });
    })
  );

  const handleExportStudentCsv = studentForm.handleSubmit((values) =>
    runAction("export-student-csv", async () => {
      const csv = await secretariatExportStudentCsv(values.matricule.trim(), values.start.trim(), values.end.trim());
      const lines = csv.split("\n").filter(Boolean).length;
      setMessage({ variant: "success", text: `CSV etudiant genere (${lines} lignes).` });
    })
  );

  const handleExportGlobalPdf = globalForm.handleSubmit((values) =>
    runAction("export-global-pdf", async () => {
      const pdfBytes = await secretariatExportGlobalPdf(values.start.trim(), values.end.trim());
      await openPdfBytes(pdfBytes);
      setMessage({ variant: "success", text: "PDF global ouvert." });
    })
  );

  const handleExportStudentPdf = studentForm.handleSubmit((values) =>
    runAction("export-student-pdf", async () => {
      const pdfBytes = await secretariatExportStudentPdf(values.matricule.trim(), values.start.trim(), values.end.trim());
      await openPdfBytes(pdfBytes);
      setMessage({ variant: "success", text: "PDF etudiant ouvert." });
    })
  );

  return (
    <Screen>
      <Section title="Rapports" description="Generation et export des rapports de presence.">
        {message ? <InlineMessage variant={message.variant} message={message.text} /> : null}

        <View style={styles.modeRow}>
          <ModeChip
            label="Global"
            active={scopeMode === "global"}
            onPress={() => {
              setScopeMode("global");
              setDetailMode("global-ue");
            }}
          />
          <ModeChip
            label="Etudiant"
            active={scopeMode === "student"}
            onPress={() => {
              setScopeMode("student");
              setDetailMode("student-ue");
            }}
          />
        </View>
      </Section>

      <Section title="Periode globale" description="Parametres utilises pour les analyses globales.">
        <View style={styles.form}>
          <Controller
            control={globalForm.control}
            name="start"
            rules={{ required: "Date debut requise" }}
            render={({ field: { onChange, value }, fieldState }) => (
              <DateTimeField
                label="Date debut"
                value={value}
                onChangeText={onChange}
                mode="date"
                placeholder="Selectionner une date"
                error={fieldState.error?.message}
              />
            )}
          />
          <Controller
            control={globalForm.control}
            name="end"
            rules={{ required: "Date fin requise" }}
            render={({ field: { onChange, value }, fieldState }) => (
              <DateTimeField
                label="Date fin"
                value={value}
                onChangeText={onChange}
                mode="date"
                placeholder="Selectionner une date"
                error={fieldState.error?.message}
              />
            )}
          />
          <View style={styles.actionsRow}>
            <Button
              label="Generer global"
              onPress={() => void handleGenerateGlobal()}
              loading={busyAction === "generate-global"}
            />
            <Button
              label="CSV global"
              variant="secondary"
              onPress={() => void handleExportGlobalCsv()}
              loading={busyAction === "export-global-csv"}
            />
            <Button
              label="PDF global"
              variant="secondary"
              onPress={() => void handleExportGlobalPdf()}
              loading={busyAction === "export-global-pdf"}
            />
          </View>
        </View>
      </Section>

      <Section title="Periode etudiant" description="Parametres pour un etudiant specifique.">
        <View style={styles.form}>
          <Controller
            control={studentForm.control}
            name="matricule"
            rules={{ required: "Matricule requis" }}
            render={({ field: { onChange, value }, fieldState }) => (
              <TextField
                label="Matricule etudiant"
                value={value}
                onChangeText={onChange}
                error={fieldState.error?.message}
              />
            )}
          />
          <Controller
            control={studentForm.control}
            name="start"
            rules={{ required: "Date debut requise" }}
            render={({ field: { onChange, value }, fieldState }) => (
              <DateTimeField
                label="Date debut"
                value={value}
                onChangeText={onChange}
                mode="date"
                placeholder="Selectionner une date"
                error={fieldState.error?.message}
              />
            )}
          />
          <Controller
            control={studentForm.control}
            name="end"
            rules={{ required: "Date fin requise" }}
            render={({ field: { onChange, value }, fieldState }) => (
              <DateTimeField
                label="Date fin"
                value={value}
                onChangeText={onChange}
                mode="date"
                placeholder="Selectionner une date"
                error={fieldState.error?.message}
              />
            )}
          />
          <View style={styles.actionsRow}>
            <Button
              label="Generer etudiant"
              onPress={() => void handleGenerateStudent()}
              loading={busyAction === "generate-student"}
            />
            <Button
              label="CSV etudiant"
              variant="secondary"
              onPress={() => void handleExportStudentCsv()}
              loading={busyAction === "export-student-csv"}
            />
            <Button
              label="PDF etudiant"
              variant="secondary"
              onPress={() => void handleExportStudentPdf()}
              loading={busyAction === "export-student-pdf"}
            />
          </View>
        </View>
      </Section>

      <Section title="Synthese" description="Indicateurs principaux du rapport actif.">
        {currentReport && reportMetrics ? (
          <View style={styles.metrics}>
            <StatCard label="Heures prevues" value={formatNumber(reportMetrics.planned)} />
            <StatCard label="Heures suivies" value={formatNumber(reportMetrics.attended)} />
            <StatCard label="Excuses paralleles" value={formatNumber(reportMetrics.excused)} />
            <StatCard label="Abs non justifiees" value={formatNumber(reportMetrics.absNonJust)} />
            <StatCard label="Taux de presence" value={reportMetrics.rate} />
          </View>
        ) : (
          <EmptyState title="Aucun rapport actif" description="Generez un rapport global ou etudiant pour afficher la synthese." />
        )}
      </Section>

      <Section title="Details" description="Vue detaillee selectionnee selon votre mode actif.">
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.modeRow}>
          {scopeMode === "global" ? (
            <>
              <ModeChip label="Par UE" active={detailMode === "global-ue"} onPress={() => setDetailMode("global-ue")} />
              <ModeChip label="Par bloc" active={detailMode === "global-bloc"} onPress={() => setDetailMode("global-bloc")} />
              <ModeChip label="Par prof" active={detailMode === "global-prof"} onPress={() => setDetailMode("global-prof")} />
            </>
          ) : (
            <>
              <ModeChip label="Par UE" active={detailMode === "student-ue"} onPress={() => setDetailMode("student-ue")} />
              <ModeChip label="Par prof" active={detailMode === "student-prof"} onPress={() => setDetailMode("student-prof")} />
              <ModeChip label="Par bloc" active={detailMode === "student-bloc"} onPress={() => setDetailMode("student-bloc")} />
            </>
          )}
        </ScrollView>

        <View style={styles.actionsRow}>
          {scopeMode === "global" ? (
            <Button
              label="Actualiser details globaux"
              variant="secondary"
              onPress={() => void handleLoadGlobalDetails()}
              loading={busyAction === `detail-${detailMode}`}
            />
          ) : (
            <Button
              label="Actualiser details etudiant"
              variant="secondary"
              onPress={() => void handleLoadStudentDetails()}
              loading={busyAction === `detail-${detailMode}`}
            />
          )}
        </View>

        {detailRows.length === 0 ? (
          <EmptyState title="Aucun detail" description="Lancez une analyse detaillee pour afficher des lignes." />
        ) : (
          <View style={styles.list}>
            {detailRows.map((row) => (
              <ListItem key={row.id} title={row.title} subtitle={row.subtitle} meta={row.meta} />
            ))}
          </View>
        )}
      </Section>

      <Section title="Historique" description="Derniers rapports generes.">
        {historyQuery.loading ? <Text style={styles.info}>Chargement...</Text> : null}
        {historyQuery.error ? <InlineMessage variant="error" message="Erreur lors du chargement de l'historique." /> : null}
        {historyQuery.data && historyQuery.data.length === 0 ? (
          <EmptyState title="Aucun rapport" description="Aucun rapport genere recemment." />
        ) : (
          <View style={styles.list}>
            {historyQuery.data?.slice(0, 12).map((report) => (
              <ListItem
                key={report.id}
                title={`${scopeLabel(report.scope)} | ${formatNumber(report.heures_suivies)} h suivies`}
                subtitle={`${formatDateTime(report.periode_debut)} -> ${formatDateTime(report.periode_fin)}`}
                meta={`Genere par: ${report.generated_by}`}
              />
            ))}
          </View>
        )}
      </Section>

      <Button
        label="Actualiser"
        variant="secondary"
        onPress={() => {
          void historyQuery.reload();
        }}
      />
    </Screen>
  );
}

function ModeChip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.modeChip, active ? styles.modeChipActive : null]}>
      <Text style={[styles.modeChipText, active ? styles.modeChipTextActive : null]}>{label}</Text>
    </Pressable>
  );
}

function scopeLabel(scope: string) {
  if (scope === "GLOBAL") return "Global";
  if (scope === "ETUDIANT") return "Etudiant";
  return scope;
}

async function openPdfBytes(bytes: Uint8Array): Promise<void> {
  const base64 = bytesToBase64(bytes);
  const dataUri = `data:application/pdf;base64,${base64}`;
  await Linking.openURL(dataUri);
}

function bytesToBase64(bytes: Uint8Array): string {
  let output = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i] ?? 0;
    const b = i + 1 < bytes.length ? (bytes[i + 1] ?? 0) : 0;
    const c = i + 2 < bytes.length ? (bytes[i + 2] ?? 0) : 0;
    const triple = (a << 16) | (b << 8) | c;

    output += BASE64_CHARS[(triple >> 18) & 0x3f];
    output += BASE64_CHARS[(triple >> 12) & 0x3f];
    output += i + 1 < bytes.length ? BASE64_CHARS[(triple >> 6) & 0x3f] : "=";
    output += i + 2 < bytes.length ? BASE64_CHARS[triple & 0x3f] : "=";
  }
  return output;
}

const styles = StyleSheet.create({
  info: {
    fontFamily: theme.typography.body,
    color: theme.colors.muted,
    fontSize: 12,
  },
  list: { gap: theme.spacing.sm },
  form: { gap: theme.spacing.sm },
  actionsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.sm,
  },
  modeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  modeChip: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 999,
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: theme.colors.surface,
  },
  modeChipActive: {
    borderColor: theme.colors.primary,
    backgroundColor: "rgba(15, 118, 110, 0.12)",
  },
  modeChipText: {
    fontFamily: theme.typography.bodySemiBold,
    fontSize: 12,
    color: theme.colors.text,
  },
  modeChipTextActive: {
    color: theme.colors.primary,
  },
  metrics: {
    gap: theme.spacing.sm,
  },
});
