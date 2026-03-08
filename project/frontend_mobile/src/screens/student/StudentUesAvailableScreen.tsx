import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Screen } from "../../components/ui/Screen";
import { Section } from "../../components/ui/Section";
import { InlineMessage } from "../../components/ui/InlineMessage";
import { EmptyState } from "../../components/ui/EmptyState";
import { ListItem } from "../../components/ui/ListItem";
import { Button } from "../../components/ui/Button";
import { theme } from "../../theme";
import { useApiQuery } from "../../hooks/useApiQuery";
import { studentEnrollUe, studentGetAvailableUes } from "../../services/studentService";
import { getApiErrorMessage } from "../../utils/apiError";

export default function StudentUesAvailableScreen() {
  const uesQuery = useApiQuery(studentGetAvailableUes, []);
  const [actionCode, setActionCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleEnroll = async (ueCode: string) => {
    try {
      setError(null);
      setActionCode(ueCode);
      await studentEnrollUe(ueCode);
      await uesQuery.reload();
    } catch (err) {
      setError(getApiErrorMessage(err, "Impossible de s'inscrire à cette UE."));
    } finally {
      setActionCode(null);
    }
  };

  return (
    <Screen>
      <Section title="UE disponibles" description="Choisissez une UE à ajouter à votre parcours.">
        {uesQuery.loading ? <Text style={styles.info}>Chargement...</Text> : null}
        {uesQuery.error ? <InlineMessage variant="error" message="Erreur lors du chargement des UE." /> : null}
        {error ? <InlineMessage variant="error" message={error} /> : null}
        {uesQuery.data && uesQuery.data.length === 0 ? (
          <EmptyState title="Aucune UE" description="Aucune UE disponible pour l'instant." />
        ) : (
          <View style={styles.list}>
            {uesQuery.data?.map((ue) => (
              <ListItem
                key={ue.code}
                title={`${ue.code} • ${ue.nom}`}
                subtitle={`Bloc ${ue.bloc ?? "-"} • ${ue.credits ?? 0} crédits`}
                right={
                  <Button
                    label={actionCode === ue.code ? "Inscription..." : "S'inscrire"}
                    onPress={() => handleEnroll(ue.code)}
                    loading={actionCode === ue.code}
                    variant="primary"
                  />
                }
              />
            ))}
          </View>
        )}
      </Section>

      <Button label="Actualiser" variant="secondary" onPress={() => uesQuery.reload()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  info: { fontFamily: theme.typography.body, color: theme.colors.muted, fontSize: 12 },
  list: { gap: theme.spacing.sm }
});
