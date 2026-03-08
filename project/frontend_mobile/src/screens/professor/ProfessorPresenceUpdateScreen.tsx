import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { StyleSheet, View } from "react-native";
import { RouteProp, useRoute } from "@react-navigation/native";
import { Screen } from "../../components/ui/Screen";
import { Section } from "../../components/ui/Section";
import { InlineMessage } from "../../components/ui/InlineMessage";
import { TextField } from "../../components/ui/TextField";
import { Button } from "../../components/ui/Button";
import { theme } from "../../theme";
import { professorUpdatePresence } from "../../services/professorService";
import type { ProfessorStackParamList } from "../../types/navigation";
import { assert } from "../../utils/assert";
import { getApiErrorMessage } from "../../utils/apiError";

type FormValues = {
  status: string;
  heuresComptees: string;
};

export default function ProfessorPresenceUpdateScreen() {
  const route = useRoute<RouteProp<ProfessorStackParamList, "ProfessorPresenceUpdate">>();
  const { presenceId, status, heures_comptees } = route.params;

  assert(Boolean(presenceId), "presenceId requis");

  const form = useForm<FormValues>({
    defaultValues: {
      status: status ?? "",
      heuresComptees: heures_comptees != null ? String(heures_comptees) : ""
    }
  });

  const [error, setError] = useState<string | null>(null);
  const submitting = form.formState.isSubmitting;

  const handleSubmit = form.handleSubmit(async (values) => {
    try {
      setError(null);
      const payload: { status?: string | null; heures_comptees?: number | null } = {};
      if (values.status.trim().length > 0) payload.status = values.status.trim();
      if (values.heuresComptees.trim().length > 0) {
        const n = Number(values.heuresComptees);
        if (Number.isNaN(n)) {
          setError("Heures comptées invalides.");
          return;
        }
        payload.heures_comptees = n;
      }
      await professorUpdatePresence(presenceId, payload);
    } catch (err) {
      setError(getApiErrorMessage(err, "Impossible de mettre à jour la présence."));
    }
  });

  return (
    <Screen>
      <Section title="Mise à jour présence" description={`Présence: ${presenceId}`}>
        <View style={styles.form}>
          <Controller
            control={form.control}
            name="status"
            render={({ field: { onChange, value } }) => (
              <TextField label="Statut" value={value} onChangeText={onChange} placeholder="PRESENT" />
            )}
          />
          <Controller
            control={form.control}
            name="heuresComptees"
            render={({ field: { onChange, value } }) => (
              <TextField
                label="Heures comptées"
                value={value}
                onChangeText={onChange}
                keyboardType="numeric"
              />
            )}
          />

          {error ? <InlineMessage variant="error" message={error} /> : null}

          <Button label={submitting ? "Mise à jour..." : "Mettre à jour"} onPress={handleSubmit} loading={submitting} full />
        </View>
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: theme.spacing.sm }
});
