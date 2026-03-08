import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { StyleSheet, Text, View } from "react-native";
import { RouteProp, useNavigation, useRoute } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Screen } from "../../components/ui/Screen";
import { Section } from "../../components/ui/Section";
import { InlineMessage } from "../../components/ui/InlineMessage";
import { TextField } from "../../components/ui/TextField";
import { Button } from "../../components/ui/Button";
import { theme } from "../../theme";
import { adminGetUser, adminUpdateUser } from "../../services/adminService";
import { useApiQuery } from "../../hooks/useApiQuery";
import type { AdminStackParamList } from "../../types/navigation";
import { assert } from "../../utils/assert";
import { getApiErrorMessage } from "../../utils/apiError";

type FormValues = {
  nom: string;
  prenom: string;
  status: string;
  password: string;
};

export default function AdminUserEditScreen() {
  const route = useRoute<RouteProp<AdminStackParamList, "AdminUserEdit">>();
  const navigation = useNavigation<NativeStackNavigationProp<AdminStackParamList>>();
  const { matricule } = route.params;

  assert(Boolean(matricule), "Matricule requis");

  const userQuery = useApiQuery(() => adminGetUser(matricule), [matricule]);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const form = useForm<FormValues>({
    defaultValues: {
      nom: userQuery.data?.nom ?? "",
      prenom: userQuery.data?.prenom ?? "",
      status: userQuery.data?.status ?? "",
      password: ""
    }
  });

  useEffect(() => {
    if (userQuery.data) {
      form.reset({
        nom: userQuery.data.nom ?? "",
        prenom: userQuery.data.prenom ?? "",
        status: userQuery.data.status ?? "",
        password: ""
      });
    }
  }, [userQuery.data]);

  const submitting = form.formState.isSubmitting;

  const handleSubmit = form.handleSubmit(async (values) => {
    try {
      setError(null);
      setSuccess(null);
      await adminUpdateUser(matricule, {
        nom: values.nom.trim() || undefined,
        prenom: values.prenom.trim() || undefined,
        status: values.status.trim() || undefined,
        password: values.password.trim() || undefined
      });
      setSuccess("Utilisateur mis à jour.");
      navigation.goBack();
    } catch (err) {
      setError(getApiErrorMessage(err, "Impossible de mettre à jour l'utilisateur."));
    }
  });

  return (
    <Screen>
      <Section title="Édition utilisateur" description={`Matricule: ${matricule}`}>
        {userQuery.loading ? <Text style={styles.info}>Chargement...</Text> : null}
        {userQuery.error ? <InlineMessage variant="error" message="Erreur lors du chargement." /> : null}

        <View style={styles.form}>
          <Controller
            control={form.control}
            name="nom"
            render={({ field: { onChange, value } }) => (
              <TextField label="Nom" value={value} onChangeText={onChange} />
            )}
          />
          <Controller
            control={form.control}
            name="prenom"
            render={({ field: { onChange, value } }) => (
              <TextField label="Prénom" value={value} onChangeText={onChange} />
            )}
          />
          <Controller
            control={form.control}
            name="status"
            render={({ field: { onChange, value } }) => (
              <TextField label="Statut" value={value} onChangeText={onChange} placeholder="ACTIVE" />
            )}
          />
          <Controller
            control={form.control}
            name="password"
            render={({ field: { onChange, value } }) => (
              <TextField label="Nouveau mot de passe" value={value} onChangeText={onChange} secureTextEntry />
            )}
          />

          {error ? <InlineMessage variant="error" message={error} /> : null}
          {success ? <InlineMessage variant="success" message={success} /> : null}

          <Button label={submitting ? "Mise à jour..." : "Mettre à jour"} onPress={handleSubmit} loading={submitting} full />
        </View>
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: theme.spacing.sm },
  info: { fontFamily: theme.typography.body, fontSize: 12, color: theme.colors.muted }
});
