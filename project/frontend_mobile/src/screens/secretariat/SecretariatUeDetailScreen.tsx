import { StyleSheet, Text, View } from "react-native";
import { RouteProp, useRoute } from "@react-navigation/native";
import { Screen } from "../../components/ui/Screen";
import { Section } from "../../components/ui/Section";
import { InlineMessage } from "../../components/ui/InlineMessage";
import { Card } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { theme } from "../../theme";
import { useApiQuery } from "../../hooks/useApiQuery";
import { secretariatGetUe } from "../../services/secretariatService";
import type { SecretariatStackParamList } from "../../types/navigation";
import { assert } from "../../utils/assert";

export default function SecretariatUeDetailScreen() {
  const route = useRoute<RouteProp<SecretariatStackParamList, "SecretariatUeDetail">>();
  const { ueCode } = route.params;

  assert(Boolean(ueCode), "ueCode requis");

  const ueQuery = useApiQuery(() => secretariatGetUe(ueCode), [ueCode]);

  return (
    <Screen>
      <Section title="Détail UE" description={`UE: ${ueCode}`}>
        {ueQuery.loading ? <Text style={styles.info}>Chargement...</Text> : null}
        {ueQuery.error ? <InlineMessage variant="error" message="Erreur lors du chargement de l'UE." /> : null}
        {ueQuery.data ? (
          <Card style={styles.card}>
            <Text style={styles.title}>{ueQuery.data.code}</Text>
            <Text style={styles.subtitle}>{ueQuery.data.nom}</Text>
            <Text style={styles.line}>Bloc: {ueQuery.data.bloc ?? "--"}</Text>
            <Text style={styles.line}>Crédits: {ueQuery.data.credits ?? "--"}</Text>
            <Text style={styles.line}>Quadri: {ueQuery.data.quadri ?? "--"}</Text>
            <Text style={styles.line}>Heures CM: {ueQuery.data.nb_heures_cm ?? "--"}</Text>
            <Text style={styles.line}>Heures TP: {ueQuery.data.nb_heures_tp ?? "--"}</Text>
          </Card>
        ) : null}
      </Section>

      <Button label="Actualiser" variant="secondary" onPress={() => ueQuery.reload()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  info: { fontFamily: theme.typography.body, fontSize: 12, color: theme.colors.muted },
  card: { gap: 6 },
  title: { fontFamily: theme.typography.displayBold, fontSize: 18, color: theme.colors.text },
  subtitle: { fontFamily: theme.typography.body, color: theme.colors.muted },
  line: { fontFamily: theme.typography.body, fontSize: 12, color: theme.colors.text }
});
