import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { StyleSheet, Text, View } from "react-native";
import { Screen } from "../../components/ui/Screen";
import { Section } from "../../components/ui/Section";
import { InlineMessage } from "../../components/ui/InlineMessage";
import { EmptyState } from "../../components/ui/EmptyState";
import { ListItem } from "../../components/ui/ListItem";
import { Button } from "../../components/ui/Button";
import { TextField } from "../../components/ui/TextField";
import { Card } from "../../components/ui/Card";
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
  secretariatExportStudentCsv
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
  StudentBlocStatsForSecretariat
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

export default function SecretariatReportsScreen() {
  const historyQuery = useApiQuery(secretariatListReportsHistory, []);
  const [globalReport, setGlobalReport] = useState<ReportOut | null>(null);
  const [studentReport, setStudentReport] = useState<ReportOut | null>(null);
  const [globalByUe, setGlobalByUe] = useState<GlobalUeStats[]>([]);
  const [globalByBloc, setGlobalByBloc] = useState<GlobalBlocStats[]>([]);
  const [globalByProfessor, setGlobalByProfessor] = useState<GlobalProfessorStats[]>([]);
  const [studentByUe, setStudentByUe] = useState<StudentUeStatsForSecretariat[]>([]);
  const [studentByProfessor, setStudentByProfessor] = useState<StudentProfessorStatsForSecretariat[]>([]);
  const [studentByBloc, setStudentByBloc] = useState<StudentBlocStatsForSecretariat[]>([]);
  const [csvGlobalPreview, setCsvGlobalPreview] = useState<string | null>(null);
  const [csvStudentPreview, setCsvStudentPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const globalForm = useForm<GlobalFormValues>({
    defaultValues: { start: "", end: "" }
  });

  const studentForm = useForm<StudentFormValues>({
    defaultValues: { matricule: "", start: "", end: "" }
  });

  const handleGlobal = globalForm.handleSubmit(async (values) => {
    try {
      setError(null);
      const data = await secretariatReportGlobal(values.start.trim(), values.end.trim());
      setGlobalReport(data);
      await historyQuery.reload();
    } catch (err) {
      setError(getApiErrorMessage(err, "Impossible de générer le rapport global."));
    }
  });

  const handleStudent = studentForm.handleSubmit(async (values) => {
    try {
      setError(null);
      const data = await secretariatReportStudent(values.matricule.trim(), values.start.trim(), values.end.trim());
      setStudentReport(data);
      await historyQuery.reload();
    } catch (err) {
      setError(getApiErrorMessage(err, "Impossible de générer le rapport étudiant."));
    }
  });

  const handleGlobalByUe = globalForm.handleSubmit(async (values) => {
    try {
      setError(null);
      const data = await secretariatReportGlobalByUe(values.start.trim(), values.end.trim());
      setGlobalByUe(data);
    } catch (err) {
      setError(getApiErrorMessage(err, "Impossible de générer le rapport global par UE."));
    }
  });

  const handleGlobalByBloc = globalForm.handleSubmit(async (values) => {
    try {
      setError(null);
      const data = await secretariatReportGlobalByBloc(values.start.trim(), values.end.trim());
      setGlobalByBloc(data);
    } catch (err) {
      setError(getApiErrorMessage(err, "Impossible de générer le rapport global par bloc."));
    }
  });

  const handleGlobalByProfessor = globalForm.handleSubmit(async (values) => {
    try {
      setError(null);
      const data = await secretariatReportGlobalByProfessor(values.start.trim(), values.end.trim());
      setGlobalByProfessor(data);
    } catch (err) {
      setError(getApiErrorMessage(err, "Impossible de générer le rapport global par professeur."));
    }
  });

  const handleStudentByUe = studentForm.handleSubmit(async (values) => {
    try {
      setError(null);
      const data = await secretariatReportStudentByUe(values.matricule.trim(), values.start.trim(), values.end.trim());
      setStudentByUe(data);
    } catch (err) {
      setError(getApiErrorMessage(err, "Impossible de générer le rapport étudiant par UE."));
    }
  });

  const handleStudentByProfessor = studentForm.handleSubmit(async (values) => {
    try {
      setError(null);
      const data = await secretariatReportStudentByProfessor(values.matricule.trim(), values.start.trim(), values.end.trim());
      setStudentByProfessor(data);
    } catch (err) {
      setError(getApiErrorMessage(err, "Impossible de générer le rapport étudiant par professeur."));
    }
  });

  const handleStudentByBloc = studentForm.handleSubmit(async (values) => {
    try {
      setError(null);
      const data = await secretariatReportStudentByBloc(values.matricule.trim(), values.start.trim(), values.end.trim());
      setStudentByBloc(data);
    } catch (err) {
      setError(getApiErrorMessage(err, "Impossible de générer le rapport étudiant par bloc."));
    }
  });

  const handleExportGlobal = globalForm.handleSubmit(async (values) => {
    try {
      setError(null);
      const csv = await secretariatExportGlobalCsv(values.start.trim(), values.end.trim());
      setCsvGlobalPreview(csv.split("\n").slice(0, 10).join("\n"));
    } catch (err) {
      setError(getApiErrorMessage(err, "Impossible d'exporter le CSV global."));
    }
  });

  const handleExportStudent = studentForm.handleSubmit(async (values) => {
    try {
      setError(null);
      const csv = await secretariatExportStudentCsv(values.matricule.trim(), values.start.trim(), values.end.trim());
      setCsvStudentPreview(csv.split("\n").slice(0, 10).join("\n"));
    } catch (err) {
      setError(getApiErrorMessage(err, "Impossible d'exporter le CSV étudiant."));
    }
  });

  return (
    <Screen>
      <Section title="Rapports" description="Génération et suivi des rapports de présence.">
        {error ? <InlineMessage variant="error" message={error} /> : null}
      </Section>

      <Section title="Rapport global" description="Période complète pour l'ensemble des présences.">
        <View style={styles.form}>
          <Controller
            control={globalForm.control}
            name="start"
            rules={{ required: "Date début requise" }}
            render={({ field: { onChange, value }, fieldState }) => (
              <TextField
                label="Date début"
                value={value}
                onChangeText={onChange}
                placeholder="YYYY-MM-DD"
                error={fieldState.error?.message}
              />
            )}
          />
          <Controller
            control={globalForm.control}
            name="end"
            rules={{ required: "Date fin requise" }}
            render={({ field: { onChange, value }, fieldState }) => (
              <TextField
                label="Date fin"
                value={value}
                onChangeText={onChange}
                placeholder="YYYY-MM-DD"
                error={fieldState.error?.message}
              />
            )}
          />
          <Button label="Générer" onPress={handleGlobal} />
        </View>
        {globalReport ? <ReportCard title="Rapport global" report={globalReport} /> : null}
      </Section>

      <Section title="Rapport étudiant" description="Synthèse par étudiant sur une période.">
        <View style={styles.form}>
          <Controller
            control={studentForm.control}
            name="matricule"
            rules={{ required: "Matricule requis" }}
            render={({ field: { onChange, value }, fieldState }) => (
              <TextField
                label="Matricule étudiant"
                value={value}
                onChangeText={onChange}
                error={fieldState.error?.message}
              />
            )}
          />
          <Controller
            control={studentForm.control}
            name="start"
            rules={{ required: "Date début requise" }}
            render={({ field: { onChange, value }, fieldState }) => (
              <TextField
                label="Date début"
                value={value}
                onChangeText={onChange}
                placeholder="YYYY-MM-DD"
                error={fieldState.error?.message}
              />
            )}
          />
          <Controller
            control={studentForm.control}
            name="end"
            rules={{ required: "Date fin requise" }}
            render={({ field: { onChange, value }, fieldState }) => (
              <TextField
                label="Date fin"
                value={value}
                onChangeText={onChange}
                placeholder="YYYY-MM-DD"
                error={fieldState.error?.message}
              />
            )}
          />
          <Button label="Générer" onPress={handleStudent} />
        </View>
        {studentReport ? <ReportCard title="Rapport étudiant" report={studentReport} /> : null}
      </Section>

      <Section title="Rapports globaux avancés" description="Découpage par UE, bloc ou professeur.">
        <View style={styles.actionsRow}>
          <Button label="Par UE" variant="secondary" onPress={handleGlobalByUe} />
          <Button label="Par bloc" variant="secondary" onPress={handleGlobalByBloc} />
          <Button label="Par professeur" variant="secondary" onPress={handleGlobalByProfessor} />
        </View>

        <View style={styles.list}>
          {globalByUe.map((row) => (
            <ListItem
              key={`ue-${row.ue_code}`}
              title={`${row.ue_code} • ${row.ue_intitule ?? "UE"}`}
              subtitle={`Bloc: ${row.bloc ?? "--"}`}
              meta={`Heures suivies: ${formatNumber(row.heures_suivies)}`}
            />
          ))}
          {globalByBloc.map((row) => (
            <ListItem
              key={`bloc-${row.bloc}`}
              title={`Bloc ${row.bloc}`}
              subtitle={`Heures suivies: ${formatNumber(row.heures_suivies)}`}
            />
          ))}
          {globalByProfessor.map((row) => (
            <ListItem
              key={`prof-${row.prof_matricule}`}
              title={`${row.prof_prenom ?? ""} ${row.prof_nom ?? ""}`.trim() || row.prof_matricule}
              subtitle={`Heures suivies: ${formatNumber(row.heures_suivies)}`}
              meta={`Matricule: ${row.prof_matricule}`}
            />
          ))}
        </View>
      </Section>

      <Section title="Rapports étudiants avancés" description="Découpage par UE, professeur ou bloc.">
        <View style={styles.actionsRow}>
          <Button label="Par UE" variant="secondary" onPress={handleStudentByUe} />
          <Button label="Par professeur" variant="secondary" onPress={handleStudentByProfessor} />
          <Button label="Par bloc" variant="secondary" onPress={handleStudentByBloc} />
        </View>

        <View style={styles.list}>
          {studentByUe.map((row) => (
            <ListItem
              key={`stu-ue-${row.ue_code}`}
              title={`${row.ue_code} • ${row.ue_intitule ?? "UE"}`}
              subtitle={`Heures suivies: ${formatNumber(row.heures_suivies)}`}
              meta={`Matricule: ${row.student_matricule}`}
            />
          ))}
          {studentByProfessor.map((row) => (
            <ListItem
              key={`stu-prof-${row.prof_matricule}`}
              title={`${row.prof_prenom ?? ""} ${row.prof_nom ?? ""}`.trim() || row.prof_matricule}
              subtitle={`Heures suivies: ${formatNumber(row.heures_suivies)}`}
              meta={`Matricule: ${row.student_matricule}`}
            />
          ))}
          {studentByBloc.map((row) => (
            <ListItem
              key={`stu-bloc-${row.bloc}`}
              title={`Bloc ${row.bloc}`}
              subtitle={`Heures suivies: ${formatNumber(row.heures_suivies)}`}
              meta={`Matricule: ${row.student_matricule}`}
            />
          ))}
        </View>
      </Section>

      <Section title="Export CSV" description="Générer un extrait CSV (aperçu 10 lignes).">
        <View style={styles.actionsRow}>
          <Button label="Export global" variant="secondary" onPress={handleExportGlobal} />
          <Button label="Export étudiant" variant="secondary" onPress={handleExportStudent} />
        </View>

        {csvGlobalPreview ? (
          <Card style={styles.previewCard}>
            <Text style={styles.previewTitle}>CSV global</Text>
            <Text style={styles.previewText}>{csvGlobalPreview}</Text>
          </Card>
        ) : null}
        {csvStudentPreview ? (
          <Card style={styles.previewCard}>
            <Text style={styles.previewTitle}>CSV étudiant</Text>
            <Text style={styles.previewText}>{csvStudentPreview}</Text>
          </Card>
        ) : null}
      </Section>

      <Section title="Historique" description="Rapports générés récemment.">
        {historyQuery.loading ? <Text style={styles.info}>Chargement...</Text> : null}
        {historyQuery.error ? <InlineMessage variant="error" message="Erreur lors du chargement de l'historique." /> : null}
        {historyQuery.data && historyQuery.data.length === 0 ? (
          <EmptyState title="Aucun rapport" description="Aucun rapport généré récemment." />
        ) : (
          <View style={styles.list}>
            {historyQuery.data?.map((report) => (
              <ListItem
                key={report.id}
                title={`Scope: ${report.scope}`}
                subtitle={`Période: ${formatDateTime(report.periode_debut)} → ${formatDateTime(report.periode_fin)}`}
                meta={`Généré par: ${report.generated_by}`}
              />
            ))}
          </View>
        )}
      </Section>

      <Button label="Actualiser" variant="secondary" onPress={() => historyQuery.reload()} />
    </Screen>
  );
}

function ReportCard({ title, report }: { title: string; report: ReportOut }) {
  return (
    <Card style={styles.reportCard}>
      <Text style={styles.reportTitle}>{title}</Text>
      <Text style={styles.reportLine}>Heures inscrites: {formatNumber(report.heures_inscrites)}</Text>
      <Text style={styles.reportLine}>Heures suivies: {formatNumber(report.heures_suivies)}</Text>
      <Text style={styles.reportLine}>Absences justifiées: {formatNumber(report.heures_abs_justifiees)}</Text>
      <Text style={styles.reportLine}>Absences non justifiées: {formatNumber(report.heures_abs_non_justifiees)}</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  info: { fontFamily: theme.typography.body, color: theme.colors.muted, fontSize: 12 },
  list: { gap: theme.spacing.sm },
  form: { gap: theme.spacing.sm },
  reportCard: { gap: 6 },
  reportTitle: { fontFamily: theme.typography.bodySemiBold, fontSize: 14, color: theme.colors.text },
  reportLine: { fontFamily: theme.typography.body, fontSize: 12, color: theme.colors.muted },
  actionsRow: { flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.sm },
  previewCard: { marginTop: theme.spacing.sm },
  previewTitle: { fontFamily: theme.typography.bodySemiBold, marginBottom: 6 },
  previewText: { fontFamily: theme.typography.body, fontSize: 11, color: theme.colors.muted }
});
