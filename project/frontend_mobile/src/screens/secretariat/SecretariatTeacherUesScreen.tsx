import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { StyleSheet, View } from "react-native";
import { Screen } from "../../components/ui/Screen";
import { Section } from "../../components/ui/Section";
import { InlineMessage } from "../../components/ui/InlineMessage";
import { TextField } from "../../components/ui/TextField";
import { Button } from "../../components/ui/Button";
import { theme } from "../../theme";
import { secretariatAssignTeacherUe } from "../../services/secretariatService";
import { getApiErrorMessage } from "../../utils/apiError";

type FormValues = {
  professorMatricule: string;
  ueCode: string;
};

export default function SecretariatTeacherUesScreen() {
  const form = useForm<FormValues>({
    defaultValues: { professorMatricule: "", ueCode: "" }
  });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const submitting = form.formState.isSubmitting;

  const handleSubmit = form.handleSubmit(async (values) => {
    try {
      setError(null);
      setSuccess(null);
      await secretariatAssignTeacherUe(values.professorMatricule.trim(), values.ueCode.trim());
      setSuccess("Affectation enregistrée.");
      form.reset({ professorMatricule: "", ueCode: "" });
    } catch (err) {
      setError(getApiErrorMessage(err, "Impossible d'affecter le professeur."));
    }
  });

  return (
    <Screen>
      <Section title="Affectation professeurs" description="Associer un professeur à une UE.">
        <View style={styles.form}>
          <Controller
            control={form.control}
            name="professorMatricule"
            rules={{ required: "Matricule requis" }}
            render={({ field: { onChange, value }, fieldState }) => (
              <TextField label="Matricule professeur" value={value} onChangeText={onChange} error={fieldState.error?.message} />
            )}
          />
          <Controller
            control={form.control}
            name="ueCode"
            rules={{ required: "Code UE requis" }}
            render={({ field: { onChange, value }, fieldState }) => (
              <TextField label="Code UE" value={value} onChangeText={onChange} error={fieldState.error?.message} />
            )}
          />

          {error ? <InlineMessage variant="error" message={error} /> : null}
          {success ? <InlineMessage variant="success" message={success} /> : null}

          <Button label={submitting ? "Enregistrement..." : "Affecter"} onPress={handleSubmit} loading={submitting} full />
        </View>
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: theme.spacing.sm }
});
