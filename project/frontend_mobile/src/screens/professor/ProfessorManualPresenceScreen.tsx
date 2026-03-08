import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { StyleSheet, Text, View } from "react-native";
import { RouteProp, useRoute } from "@react-navigation/native";
import { Screen } from "../../components/ui/Screen";
import { Section } from "../../components/ui/Section";
import { InlineMessage } from "../../components/ui/InlineMessage";
import { TextField } from "../../components/ui/TextField";
import { Button } from "../../components/ui/Button";
import { theme } from "../../theme";
import { professorMarkManualPresence } from "../../services/professorService";
import type { ProfessorStackParamList } from "../../types/navigation";
import { assert } from "../../utils/assert";
import { getApiErrorMessage } from "../../utils/apiError";

type FormValues = {
  studentMatricule: string;
  status: string;
  heuresComptees: string;
};

export default function ProfessorManualPresenceScreen() {
  const route = useRoute<RouteProp<ProfessorStackParamList, "ProfessorManualPresence">>();
  const { sessionId } = route.params;

  assert(Boolean(sessionId), "sessionId requis");

  const form = useForm<FormValues>({
    defaultValues: {
      studentMatricule: "",
      status: "PRESENT",
      heuresComptees: ""
    }
  });

  const [error, setError] = useState<string | null>(null);
  const submitting = form.formState.isSubmitting;

  const handleSubmit = form.handleSubmit(async (values) => {
    try {
      setError(null);
      const heures = values.heuresComptees.trim();
      if (heures.length > 0) {
        const n = Number(heures);
        if (Number.isNaN(n)) {
          setError("Heures comptées invalides.");
          return;
        }
      }
      await professorMarkManualPresence(sessionId, {
        student_matricule: values.studentMatricule.trim(),
        status: values.status.trim() || undefined,
        heures_comptees: heures.length > 0 ? Number(heures) : undefined
      });
      form.reset({ studentMatricule: "", status: "PRESENT", heuresComptees: "" });
    } catch (err) {
      setError(getApiErrorMessage(err, "Impossible d'enregistrer la présence manuelle."));
    }
  });

  return (
    <Screen>
      <Section title="Présence manuelle" description={`Session: ${sessionId}`}>
        <View style={styles.form}>
          <Controller
            control={form.control}
            name="studentMatricule"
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
            control={form.control}
            name="status"
            render={({ field: { onChange, value } }) => (
              <TextField
                label="Statut"
                value={value}
                onChangeText={onChange}
                placeholder="PRESENT"
              />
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
                placeholder="Ex: 2"
                keyboardType="numeric"
              />
            )}
          />

          {error ? <InlineMessage variant="error" message={error} /> : null}

          <Button
            label={submitting ? "Enregistrement..." : "Enregistrer"}
            onPress={handleSubmit}
            loading={submitting}
            full
          />
        </View>
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: theme.spacing.sm },
  info: { fontFamily: theme.typography.body, fontSize: 12, color: theme.colors.muted }
});
