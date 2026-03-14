import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { StyleSheet, Text, View } from "react-native";
import { Screen } from "../../components/ui/Screen";
import { Section } from "../../components/ui/Section";
import { InlineMessage } from "../../components/ui/InlineMessage";
import { EmptyState } from "../../components/ui/EmptyState";
import { TextField } from "../../components/ui/TextField";
import { DateTimeField } from "../../components/ui/DateTimeField";
import { Button } from "../../components/ui/Button";
import { ListItem } from "../../components/ui/ListItem";
import { Badge } from "../../components/ui/Badge";
import { theme } from "../../theme";
import { useApiQuery } from "../../hooks/useApiQuery";
import { secretariatListPresences } from "../../services/secretariatService";
import { formatDateTime } from "../../utils/format";

type FormValues = {
  studentMatricule: string;
  ueCode: string;
  start: string;
  end: string;
  heureMin: string;
  heureMax: string;
};

type Filters = {
  studentMatricule: string;
  ueCode: string;
  start: string;
  end: string;
  heureMin: string;
  heureMax: string;
};

export default function SecretariatPresencesScreen() {
  const [filters, setFilters] = useState<Filters>({
    studentMatricule: "",
    ueCode: "",
    start: "",
    end: "",
    heureMin: "",
    heureMax: ""
  });

  const form = useForm<FormValues>({ defaultValues: filters });

  const presencesQuery = useApiQuery(
    () =>
      secretariatListPresences({
        student_matricule: filters.studentMatricule || null,
        ue_code: filters.ueCode || null,
        start: filters.start || null,
        end: filters.end || null,
        heure_min: filters.heureMin || null,
        heure_max: filters.heureMax || null
      }),
    [filters]
  );

  const handleSearch = form.handleSubmit((values) => {
    setFilters({
      studentMatricule: values.studentMatricule.trim(),
      ueCode: values.ueCode.trim(),
      start: values.start.trim(),
      end: values.end.trim(),
      heureMin: values.heureMin.trim(),
      heureMax: values.heureMax.trim()
    });
  });

  return (
    <Screen>
      <Section title="Présences" description="Consultation globale des présences.">
        <View style={styles.form}>
          <Controller
            control={form.control}
            name="studentMatricule"
            render={({ field: { onChange, value } }) => (
              <TextField label="Matricule étudiant" value={value} onChangeText={onChange} />
            )}
          />
          <Controller
            control={form.control}
            name="ueCode"
            render={({ field: { onChange, value } }) => (
              <TextField label="Code UE" value={value} onChangeText={onChange} />
            )}
          />
          <Controller
            control={form.control}
            name="start"
            render={({ field: { onChange, value } }) => (
              <DateTimeField
                label="Début (datetime)"
                value={value}
                onChangeText={onChange}
                mode="datetime"
                placeholder="Sélectionner une date et heure"
              />
            )}
          />
          <Controller
            control={form.control}
            name="end"
            render={({ field: { onChange, value } }) => (
              <DateTimeField
                label="Fin (datetime)"
                value={value}
                onChangeText={onChange}
                mode="datetime"
                placeholder="Sélectionner une date et heure"
              />
            )}
          />
          <Controller
            control={form.control}
            name="heureMin"
            render={({ field: { onChange, value } }) => (
              <DateTimeField
                label="Heure min"
                value={value}
                onChangeText={onChange}
                mode="time"
                placeholder="Sélectionner une heure"
              />
            )}
          />
          <Controller
            control={form.control}
            name="heureMax"
            render={({ field: { onChange, value } }) => (
              <DateTimeField
                label="Heure max"
                value={value}
                onChangeText={onChange}
                mode="time"
                placeholder="Sélectionner une heure"
              />
            )}
          />

          <Button label="Rechercher" onPress={handleSearch} />
        </View>

        {presencesQuery.loading ? <Text style={styles.info}>Chargement...</Text> : null}
        {presencesQuery.error ? <InlineMessage variant="error" message="Erreur lors du chargement des présences." /> : null}

        {presencesQuery.data && presencesQuery.data.length === 0 ? (
          <EmptyState title="Aucune présence" description="Aucune présence ne correspond aux filtres." />
        ) : (
          <View style={styles.list}>
            {presencesQuery.data?.map((presence) => (
              <ListItem
                key={presence.id}
                title={`Étudiant: ${presence.student_matricule}`}
                subtitle={`Session: ${presence.session_id}`}
                meta={`Horodatage: ${formatDateTime(presence.horodatage)}`}
                right={<Badge label={presence.status} />}
              />
            ))}
          </View>
        )}
      </Section>

      <Button label="Actualiser" variant="secondary" onPress={() => presencesQuery.reload()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: theme.spacing.sm },
  info: { fontFamily: theme.typography.body, fontSize: 12, color: theme.colors.muted },
  list: { gap: theme.spacing.sm, marginTop: theme.spacing.sm }
});
