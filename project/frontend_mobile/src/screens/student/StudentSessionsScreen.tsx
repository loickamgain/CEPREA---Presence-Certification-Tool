import { StyleSheet, Text, View } from "react-native";
import { Screen } from "../../components/ui/Screen";
import { Section } from "../../components/ui/Section";
import { InlineMessage } from "../../components/ui/InlineMessage";
import { EmptyState } from "../../components/ui/EmptyState";
import { Badge } from "../../components/ui/Badge";
import { ListItem } from "../../components/ui/ListItem";
import { Button } from "../../components/ui/Button";
import { theme } from "../../theme";
import { useApiQuery } from "../../hooks/useApiQuery";
import { studentGetSessions } from "../../services/studentService";
import { formatDate, formatTimeRange } from "../../utils/format";

export default function StudentSessionsScreen() {
  const sessionsQuery = useApiQuery(studentGetSessions, []);

  return (
    <Screen>
      <Section title="Mes sessions" description="Planning des sessions associées à vos UE.">
        {sessionsQuery.loading ? <Text style={styles.info}>Chargement...</Text> : null}
        {sessionsQuery.error ? <InlineMessage variant="error" message="Erreur lors du chargement des sessions." /> : null}
        {sessionsQuery.data && sessionsQuery.data.length === 0 ? (
          <EmptyState title="Aucune session" description="Vous n'avez pas encore de sessions planifiées." />
        ) : (
          <View style={styles.list}>
            {sessionsQuery.data?.map((session) => (
              <ListItem
                key={session.id}
                title={`${session.ue_code} • ${session.session_type}`}
                subtitle={`${formatDate(session.jour)} • ${formatTimeRange(session.start_time, session.end_time)}`}
                meta={session.location_nom ? `Lieu: ${session.location_nom}` : "Lieu non défini"}
                right={<Badge label={session.is_distance ? "Distance" : "Présentiel"} />}
              />
            ))}
          </View>
        )}
      </Section>

      <Button label="Actualiser" variant="secondary" onPress={() => sessionsQuery.reload()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  info: { fontFamily: theme.typography.body, color: theme.colors.muted, fontSize: 12 },
  list: { gap: theme.spacing.sm }
});
