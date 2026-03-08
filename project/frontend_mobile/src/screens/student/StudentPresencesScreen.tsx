import { StyleSheet, Text, View } from "react-native";
import { Screen } from "../../components/ui/Screen";
import { Section } from "../../components/ui/Section";
import { InlineMessage } from "../../components/ui/InlineMessage";
import { EmptyState } from "../../components/ui/EmptyState";
import { ListItem } from "../../components/ui/ListItem";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { theme } from "../../theme";
import { useApiQuery } from "../../hooks/useApiQuery";
import { studentGetPresences } from "../../services/studentService";
import { formatDateTime } from "../../utils/format";

export default function StudentPresencesScreen() {
  const presencesQuery = useApiQuery(studentGetPresences, []);

  return (
    <Screen>
      <Section title="Mes présences" description="Historique de vos présences enregistrées.">
        {presencesQuery.loading ? <Text style={styles.info}>Chargement...</Text> : null}
        {presencesQuery.error ? <InlineMessage variant="error" message="Erreur lors du chargement des présences." /> : null}
        {presencesQuery.data && presencesQuery.data.length === 0 ? (
          <EmptyState title="Aucune présence" description="Aucune présence enregistrée pour l'instant." />
        ) : (
          <View style={styles.list}>
            {presencesQuery.data?.map((presence) => (
              <ListItem
                key={presence.id}
                title={`Session ${presence.session_id}`}
                subtitle={`Horodatage: ${formatDateTime(presence.horodatage)}`}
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
  info: { fontFamily: theme.typography.body, color: theme.colors.muted, fontSize: 12 },
  list: { gap: theme.spacing.sm }
});
