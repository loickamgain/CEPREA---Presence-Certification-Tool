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
import { theme } from "../../theme";
import { useApiQuery } from "../../hooks/useApiQuery";
import { studentCreateJustification, studentGetJustifications } from "../../services/studentService";
import { formatDateTime } from "../../utils/format";
import { getApiErrorMessage } from "../../utils/apiError";

type JustifFormValues = {
  presenceId: string;
  justifType: string;
  fichierRef: string;
  intitule: string;
};

export default function StudentJustificationsScreen() {
  const justifsQuery = useApiQuery(studentGetJustifications, []);
  const [actionError, setActionError] = useState<string | null>(null);
  const form = useForm<JustifFormValues>({
    defaultValues: { presenceId: "", justifType: "", fichierRef: "", intitule: "" }
  });

  const submitting = form.formState.isSubmitting;

  const handleSubmit = form.handleSubmit(async (values) => {
    try {
      setActionError(null);
      await studentCreateJustification({
        presence_id: values.presenceId.trim(),
        justif_type: values.justifType.trim(),
        fichier_ref: values.fichierRef.trim(),
        intitule: values.intitule.trim()
      });
      form.reset();
      await justifsQuery.reload();
    } catch (err) {
      setActionError(getApiErrorMessage(err, "Impossible d'ajouter le justificatif."));
    }
  });

  return (
    <Screen>
      <Section title="Justificatifs" description="Documents déposés pour vos absences.">
        {justifsQuery.loading ? <Text style={styles.info}>Chargement...</Text> : null}
        {justifsQuery.error ? <InlineMessage variant="error" message="Erreur lors du chargement des justificatifs." /> : null}
        {justifsQuery.data && justifsQuery.data.length === 0 ? (
          <EmptyState title="Aucun justificatif" description="Aucun justificatif déposé pour l'instant." />
        ) : (
          <View style={styles.list}>
            {justifsQuery.data?.map((justif) => (
              <ListItem
                key={justif.id}
                title={justif.intitule}
                subtitle={`Type: ${justif.justif_type} • Dépôt: ${formatDateTime(justif.date_depot)}`}
                meta={`Présence: ${justif.presence_id}`}
              />
            ))}
          </View>
        )}
      </Section>

      <Section title="Nouveau justificatif" description="Ajoutez un justificatif pour une présence.">
        <View style={styles.form}>
          <Controller
            control={form.control}
            name="presenceId"
            rules={{ required: "Presence ID requis" }}
            render={({ field: { onChange, value }, fieldState }) => (
              <TextField
                label="Presence ID"
                value={value}
                onChangeText={onChange}
                error={fieldState.error?.message}
              />
            )}
          />
          <Controller
            control={form.control}
            name="justifType"
            rules={{ required: "Type requis" }}
            render={({ field: { onChange, value }, fieldState }) => (
              <TextField
                label="Type"
                value={value}
                onChangeText={onChange}
                error={fieldState.error?.message}
              />
            )}
          />
          <Controller
            control={form.control}
            name="fichierRef"
            rules={{ required: "Référence fichier requise" }}
            render={({ field: { onChange, value }, fieldState }) => (
              <TextField
                label="Référence fichier"
                value={value}
                onChangeText={onChange}
                error={fieldState.error?.message}
              />
            )}
          />
          <Controller
            control={form.control}
            name="intitule"
            rules={{ required: "Intitulé requis" }}
            render={({ field: { onChange, value }, fieldState }) => (
              <TextField
                label="Intitulé"
                value={value}
                onChangeText={onChange}
                error={fieldState.error?.message}
              />
            )}
          />

          {actionError ? <InlineMessage variant="error" message={actionError} /> : null}

          <Button
            label={submitting ? "Envoi..." : "Ajouter le justificatif"}
            onPress={handleSubmit}
            loading={submitting}
            full
          />
        </View>
      </Section>

      <Button label="Actualiser" variant="secondary" onPress={() => justifsQuery.reload()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  info: { fontFamily: theme.typography.body, color: theme.colors.muted, fontSize: 12 },
  list: { gap: theme.spacing.sm },
  form: { gap: theme.spacing.sm }
});
