import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Screen } from "../../components/ui/Screen";
import { Section } from "../../components/ui/Section";
import { InlineMessage } from "../../components/ui/InlineMessage";
import { EmptyState } from "../../components/ui/EmptyState";
import { ListItem } from "../../components/ui/ListItem";
import { Button } from "../../components/ui/Button";
import { Badge } from "../../components/ui/Badge";
import { theme } from "../../theme";
import { useApiQuery } from "../../hooks/useApiQuery";
import { professorApproveJustification, professorGetJustifications, professorRejectJustification } from "../../services/professorService";
import { formatDate, formatTimeRange } from "../../utils/format";
import { getApiErrorMessage } from "../../utils/apiError";

export default function ProfessorJustificationsScreen() {
  const justifsQuery = useApiQuery(professorGetJustifications, []);
  const [actionId, setActionId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleApprove = async (id: string) => {
    try {
      setError(null);
      setActionId(id);
      await professorApproveJustification(id);
      await justifsQuery.reload();
    } catch (err) {
      setError(getApiErrorMessage(err, "Impossible d'approuver le justificatif."));
    } finally {
      setActionId(null);
    }
  };

  const handleReject = async (id: string) => {
    try {
      setError(null);
      setActionId(id);
      await professorRejectJustification(id);
      await justifsQuery.reload();
    } catch (err) {
      setError(getApiErrorMessage(err, "Impossible de refuser le justificatif."));
    } finally {
      setActionId(null);
    }
  };

  return (
    <Screen>
      <Section title="Justificatifs" description="Validation des justificatifs étudiants.">
        {justifsQuery.loading ? <Text style={styles.info}>Chargement...</Text> : null}
        {justifsQuery.error ? <InlineMessage variant="error" message="Erreur lors du chargement des justificatifs." /> : null}
        {error ? <InlineMessage variant="error" message={error} /> : null}
        {justifsQuery.data && justifsQuery.data.length === 0 ? (
          <EmptyState title="Aucun justificatif" description="Aucune demande en attente." />
        ) : (
          <View style={styles.list}>
            {justifsQuery.data?.map((justif) => (
              <ListItem
                key={justif.id}
                title={`${justif.ue_code} • ${justif.intitule}`}
                subtitle={`Étudiant: ${justif.student_matricule} • ${formatDate(justif.session_jour)} • ${formatTimeRange(justif.session_start_time, justif.session_end_time)}`}
                meta={`Type: ${justif.justif_type}`}
                right={
                  <View style={styles.actions}>
                    <Badge label={justif.presence_status} />
                    <Button
                      label="Approuver"
                      variant="primary"
                      loading={actionId === justif.id}
                      onPress={() => handleApprove(justif.id)}
                    />
                    <Button
                      label="Refuser"
                      variant="secondary"
                      loading={actionId === justif.id}
                      onPress={() => handleReject(justif.id)}
                    />
                  </View>
                }
              />
            ))}
          </View>
        )}
      </Section>

      <Button label="Actualiser" variant="secondary" onPress={() => justifsQuery.reload()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  info: { fontFamily: theme.typography.body, color: theme.colors.muted, fontSize: 12 },
  list: { gap: theme.spacing.sm },
  actions: { gap: 6, alignItems: "flex-end" }
});
