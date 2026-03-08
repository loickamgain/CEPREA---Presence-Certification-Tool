import { StyleSheet, Text, View } from "react-native";
import { RouteProp, useNavigation, useRoute } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Screen } from "../../components/ui/Screen";
import { Section } from "../../components/ui/Section";
import { InlineMessage } from "../../components/ui/InlineMessage";
import { EmptyState } from "../../components/ui/EmptyState";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { theme } from "../../theme";
import { useApiQuery } from "../../hooks/useApiQuery";
import { professorGetSessionPresences } from "../../services/professorService";
import type { ProfessorStackParamList } from "../../types/navigation";
import { assert } from "../../utils/assert";

export default function ProfessorSessionPresencesScreen() {
  const route = useRoute<RouteProp<ProfessorStackParamList, "ProfessorSessionPresences">>();
  const navigation = useNavigation<NativeStackNavigationProp<ProfessorStackParamList>>();
  const { sessionId } = route.params;

  assert(Boolean(sessionId), "sessionId requis");

  const presencesQuery = useApiQuery(() => professorGetSessionPresences(sessionId), [sessionId]);

  return (
    <Screen>
      <Section title="Présences de la session" description={`Session: ${sessionId}`}>
        {presencesQuery.loading ? <Text style={styles.info}>Chargement...</Text> : null}
        {presencesQuery.error ? <InlineMessage variant="error" message="Erreur lors du chargement des présences." /> : null}

        {presencesQuery.data && presencesQuery.data.length === 0 ? (
          <EmptyState title="Aucune présence" description="Aucune présence enregistrée pour cette session." />
        ) : (
          <View style={styles.list}>
            {presencesQuery.data?.map((row) => (
              <Card key={`${row.student_matricule}-${row.presence_id ?? "none"}`} style={styles.row}>
                <View style={styles.rowHeader}>
                  <Text style={styles.rowTitle}>{row.student_prenom} {row.student_nom}</Text>
                  <Badge label={row.status ?? "N/A"} variant="neutral" />
                </View>
                <Text style={styles.rowMeta}>Matricule: {row.student_matricule}</Text>
                <Text style={styles.rowMeta}>Heures comptées: {row.heures_comptees ?? "--"}</Text>
                <View style={styles.actions}>
                  <Button
                    label="Modifier"
                    variant="secondary"
                    onPress={() => {
                      if (!row.presence_id) return;
                      navigation.navigate("ProfessorPresenceUpdate", {
                        presenceId: row.presence_id,
                        status: row.status ?? null,
                        heures_comptees: row.heures_comptees ?? null
                      });
                    }}
                    disabled={!row.presence_id}
                  />
                </View>
              </Card>
            ))}
          </View>
        )}
      </Section>

      <Button label="Ajouter une présence" onPress={() => navigation.navigate("ProfessorManualPresence", { sessionId })} />
      <Button label="Actualiser" variant="secondary" onPress={() => presencesQuery.reload()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  info: { fontFamily: theme.typography.body, fontSize: 12, color: theme.colors.muted },
  list: { gap: theme.spacing.sm },
  row: { gap: 6 },
  rowHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  rowTitle: { fontFamily: theme.typography.bodySemiBold, fontSize: 14, color: theme.colors.text },
  rowMeta: { fontFamily: theme.typography.body, fontSize: 12, color: theme.colors.muted },
  actions: { marginTop: 4 }
});
