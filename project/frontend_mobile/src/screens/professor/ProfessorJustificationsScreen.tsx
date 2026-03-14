import { useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { Screen } from "../../components/ui/Screen";
import { Section } from "../../components/ui/Section";
import { InlineMessage } from "../../components/ui/InlineMessage";
import { EmptyState } from "../../components/ui/EmptyState";
import { ListItem } from "../../components/ui/ListItem";
import { Button } from "../../components/ui/Button";
import { Badge } from "../../components/ui/Badge";
import { TextField } from "../../components/ui/TextField";
import { theme } from "../../theme";
import { useApiQuery } from "../../hooks/useApiQuery";
import { professorApproveJustification, professorGetJustifications, professorRejectJustification } from "../../services/professorService";
import { formatDate, formatTimeRange } from "../../utils/format";
import { getApiErrorMessage } from "../../utils/apiError";

export default function ProfessorJustificationsScreen() {
  const justifsQuery = useApiQuery(professorGetJustifications, []);
  const [actionId, setActionId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rejectModalId, setRejectModalId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");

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

  const handleReject = async (id: string, reason: string) => {
    try {
      setError(null);
      setActionId(id);
      await professorRejectJustification(id, reason);
      await justifsQuery.reload();
      setRejectModalId(null);
      setRejectReason("");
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
                      onPress={() => {
                        setRejectModalId(justif.id);
                        setRejectReason("");
                        setError(null);
                      }}
                    />
                  </View>
                }
              />
            ))}
          </View>
        )}
      </Section>

      <Button label="Actualiser" variant="secondary" onPress={() => justifsQuery.reload()} />

      <Modal
        visible={Boolean(rejectModalId)}
        transparent
        animationType="fade"
        onRequestClose={() => setRejectModalId(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Motif du refus</Text>
              <Pressable onPress={() => setRejectModalId(null)} style={styles.modalClose}>
                <Text style={styles.modalCloseText}>Fermer</Text>
              </Pressable>
            </View>
            <TextField
              label="Expliquez pourquoi la justification est refusée"
              value={rejectReason}
              onChangeText={setRejectReason}
              multiline
              numberOfLines={4}
              maxLength={1200}
              placeholder="Ex: Piece jointe illisible ou justificatif hors periode."
            />
            <Text style={styles.counter}>{rejectReason.trim().length}/1200</Text>
            <View style={styles.modalActions}>
              <Button
                label="Annuler"
                variant="secondary"
                onPress={() => setRejectModalId(null)}
                disabled={actionId === rejectModalId}
              />
              <Button
                label="Confirmer le refus"
                variant="danger"
                loading={actionId === rejectModalId}
                disabled={!rejectModalId || rejectReason.trim().length === 0}
                onPress={() => {
                  if (!rejectModalId) return;
                  void handleReject(rejectModalId, rejectReason.trim());
                }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  info: { fontFamily: theme.typography.body, color: theme.colors.muted, fontSize: 12 },
  list: { gap: theme.spacing.sm },
  actions: { gap: 6, alignItems: "flex-end" },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.4)",
    justifyContent: "center",
    padding: theme.spacing.md
  },
  modalCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.md,
    gap: theme.spacing.sm,
    ...theme.shadow.md
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  modalTitle: {
    fontFamily: theme.typography.display,
    fontSize: 18,
    color: theme.colors.text
  },
  modalClose: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6
  },
  modalCloseText: {
    fontFamily: theme.typography.bodySemiBold,
    color: theme.colors.muted,
    fontSize: 12
  },
  counter: {
    fontFamily: theme.typography.body,
    fontSize: 11,
    color: theme.colors.muted
  },
  modalActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: theme.spacing.sm
  }
});
