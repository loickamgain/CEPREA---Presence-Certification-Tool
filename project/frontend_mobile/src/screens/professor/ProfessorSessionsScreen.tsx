import { StyleSheet, Text, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Screen } from "../../components/ui/Screen";
import { Section } from "../../components/ui/Section";
import { InlineMessage } from "../../components/ui/InlineMessage";
import { EmptyState } from "../../components/ui/EmptyState";
import { ListItem } from "../../components/ui/ListItem";
import { Button } from "../../components/ui/Button";
import { Badge } from "../../components/ui/Badge";
import { theme } from "../../theme";
import { useApiQuery } from "../../hooks/useApiQuery";
import { professorGetSessions } from "../../services/professorService";
import type { ProfessorStackParamList } from "../../types/navigation";
import { formatDate, formatTimeRange } from "../../utils/format";

export default function ProfessorSessionsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<ProfessorStackParamList>>();
  const sessionsQuery = useApiQuery(professorGetSessions, []);

  return (
    <Screen>
      <Section title="Mes sessions" description="Sessions planifiées pour vos UE.">
        {sessionsQuery.loading ? <Text style={styles.info}>Chargement...</Text> : null}
        {sessionsQuery.error ? <InlineMessage variant="error" message="Erreur lors du chargement des sessions." /> : null}
        {sessionsQuery.data && sessionsQuery.data.length === 0 ? (
          <EmptyState title="Aucune session" description="Aucune session planifiée." />
        ) : (
          <View style={styles.list}>
            {sessionsQuery.data?.map((session) => (
              <ListItem
                key={session.id}
                title={`${session.ue_code} • ${session.session_type}`}
                subtitle={`${formatDate(session.jour)} • ${formatTimeRange(session.start_time, session.end_time)}`}
                meta={session.location_nom ? `Lieu: ${session.location_nom}` : "Lieu non défini"}
                right={
                  <View style={styles.right}>
                    <Badge label={session.is_distance ? "Distance" : "Présentiel"} />
                    <Button
                      label="Code"
                      variant="secondary"
                      onPress={() => navigation.navigate("ProfessorSessionCode", { sessionId: session.id })}
                    />
                    <Button
                      label="Présences"
                      variant="secondary"
                      onPress={() => navigation.navigate("ProfessorSessionPresences", { sessionId: session.id })}
                    />
                  </View>
                }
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
  list: { gap: theme.spacing.sm },
  right: { gap: 6, alignItems: "flex-end" }
});
