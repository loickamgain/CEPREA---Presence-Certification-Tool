import { useMemo, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import { Screen } from "../../components/ui/Screen";
import { Section } from "../../components/ui/Section";
import { InlineMessage } from "../../components/ui/InlineMessage";
import { EmptyState } from "../../components/ui/EmptyState";
import { ListItem } from "../../components/ui/ListItem";
import { Button } from "../../components/ui/Button";
import { TextField } from "../../components/ui/TextField";
import { Badge } from "../../components/ui/Badge";
import { theme } from "../../theme";
import { useApiQuery } from "../../hooks/useApiQuery";
import { studentCreateJustification, studentGetAbsences, studentGetJustifications } from "../../services/studentService";
import type { PresenceWithSessionOut } from "../../types/student";
import { formatDate, formatDateTime, formatTimeRange } from "../../utils/format";
import { getApiErrorMessage } from "../../utils/apiError";

const JUSTIF_TYPES = [
  { value: "MEDICAL", label: "Médical" },
  { value: "TRAIN_DELAY", label: "Retard train" },
  { value: "OTHER", label: "Autre" }
] as const;
type JustifType = (typeof JUSTIF_TYPES)[number]["value"];

const PHOTO_MEDIA_TYPES: ImagePicker.MediaType[] = ["images"];
const MAX_FILE_DATA_URL_LENGTH = 4_000_000;
const PHOTO_RESIZE_STEPS = [1280, 1024, 768, 512] as const;
const PHOTO_QUALITY_STEPS = [0.7, 0.55, 0.45, 0.35] as const;

export default function StudentJustificationsScreen() {
  const absencesQuery = useApiQuery(studentGetAbsences, []);
  const justifsQuery = useApiQuery(studentGetJustifications, []);
  const [selectedAbsence, setSelectedAbsence] = useState<PresenceWithSessionOut | null>(null);
  const [dialogVisible, setDialogVisible] = useState(false);
  const [justifType, setJustifType] = useState<JustifType>("MEDICAL");
  const [intitule, setIntitule] = useState("");
  const [fichierRef, setFichierRef] = useState<string | null>(null);
  const [fileLabel, setFileLabel] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [pickerLoading, setPickerLoading] = useState<"file" | "camera" | null>(null);
  const [actionMessage, setActionMessage] = useState<{ variant: "error" | "success"; message: string } | null>(null);

  const justifsByPresence = useMemo(() => {
    const map = new Map<string, number>();
    for (const j of justifsQuery.data ?? []) {
      map.set(j.presence_id, (map.get(j.presence_id) ?? 0) + 1);
    }
    return map;
  }, [justifsQuery.data]);

  const buildOptimizedImageDataUrl = async (uri: string): Promise<string | null> => {
    for (let index = 0; index < PHOTO_RESIZE_STEPS.length; index += 1) {
      const manipulated = await ImageManipulator.manipulateAsync(
        uri,
        [{ resize: { width: PHOTO_RESIZE_STEPS[index] } }],
        {
          compress: PHOTO_QUALITY_STEPS[index],
          format: ImageManipulator.SaveFormat.JPEG,
          base64: true
        }
      );

      if (!manipulated.base64) continue;
      const dataUrl = `data:image/jpeg;base64,${manipulated.base64}`;
      if (dataUrl.length <= MAX_FILE_DATA_URL_LENGTH) return dataUrl;
    }
    return null;
  };

  const blobToDataUrl = async (blob: Blob): Promise<string> => (
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result ?? ""));
      reader.onerror = () => reject(new Error("Impossible de lire le fichier."));
      reader.readAsDataURL(blob);
    })
  );

  const pickFromFiles = async () => {
    try {
      setPickerLoading("file");
      setActionMessage(null);

      const result = await DocumentPicker.getDocumentAsync({
        multiple: false,
        copyToCacheDirectory: true,
        type: ["application/pdf", "image/*"]
      });

      if (result.canceled) return;
      const asset = result.assets?.[0];
      if (!asset?.uri) {
        setActionMessage({ variant: "error", message: "Fichier invalide." });
        return;
      }

      if ((asset.mimeType ?? "").startsWith("image/")) {
        const imageDataUrl = await buildOptimizedImageDataUrl(asset.uri);
        if (!imageDataUrl) {
          setActionMessage({ variant: "error", message: "Image trop volumineuse. Choisissez une image plus légère." });
          return;
        }
        setFichierRef(imageDataUrl);
      } else {
        const res = await fetch(asset.uri);
        const blob = await res.blob();
        const dataUrl = await blobToDataUrl(blob);
        if (!dataUrl || dataUrl.length > MAX_FILE_DATA_URL_LENGTH) {
          setActionMessage({ variant: "error", message: "PDF trop volumineux. Essayez un fichier plus léger." });
          return;
        }
        setFichierRef(dataUrl);
      }

      setFileLabel(asset.name ?? "Fichier sélectionné");
      setActionMessage({ variant: "success", message: "Fichier sélectionné." });
    } catch (err) {
      setActionMessage({ variant: "error", message: getApiErrorMessage(err, "Impossible de sélectionner le fichier.") });
    } finally {
      setPickerLoading(null);
    }
  };

  const takePhoto = async () => {
    try {
      setPickerLoading("camera");
      setActionMessage(null);

      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        setActionMessage({
          variant: "error",
          message: "Accès caméra refusé. Autorisez la permission dans les réglages."
        });
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: PHOTO_MEDIA_TYPES,
        allowsEditing: true,
        quality: 1
      });

      if (result.canceled) return;
      const uri = result.assets?.[0]?.uri;
      if (!uri) {
        setActionMessage({ variant: "error", message: "Photo invalide." });
        return;
      }

      const imageDataUrl = await buildOptimizedImageDataUrl(uri);
      if (!imageDataUrl) {
        setActionMessage({ variant: "error", message: "Photo trop volumineuse. Prenez une photo plus légère." });
        return;
      }

      setFichierRef(imageDataUrl);
      setFileLabel("Photo capturée");
      setActionMessage({ variant: "success", message: "Photo prête pour envoi." });
    } catch (err) {
      setActionMessage({ variant: "error", message: getApiErrorMessage(err, "Impossible de prendre une photo.") });
    } finally {
      setPickerLoading(null);
    }
  };

  const handleSubmit = async () => {
    if (!selectedAbsence) {
      setActionMessage({ variant: "error", message: "Sélectionnez une absence à justifier." });
      return;
    }
    if (!intitule.trim()) {
      setActionMessage({ variant: "error", message: "Le motif est requis." });
      return;
    }
    if (!fichierRef) {
      setActionMessage({ variant: "error", message: "Ajoutez un justificatif (PDF ou photo)." });
      return;
    }

    try {
      setSubmitting(true);
      setActionMessage(null);
      await studentCreateJustification({
        presence_id: selectedAbsence.id,
        justif_type: justifType,
        fichier_ref: fichierRef,
        intitule: intitule.trim()
      });

      setActionMessage({ variant: "success", message: "Justificatif envoyé avec succès." });
      await absencesQuery.reload();
      await justifsQuery.reload();
      setTimeout(() => setDialogVisible(false), 700);
    } catch (err) {
      setActionMessage({ variant: "error", message: getApiErrorMessage(err, "Impossible d'ajouter le justificatif.") });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen>
      <Section title="Absences" description="Séances manquées, triées par date. Cliquez pour justifier.">
        {absencesQuery.loading ? <Text style={styles.info}>Chargement...</Text> : null}
        {absencesQuery.error ? <InlineMessage variant="error" message="Erreur lors du chargement des absences." /> : null}
        {absencesQuery.data && absencesQuery.data.length === 0 ? (
          <EmptyState title="Aucune absence" description="Aucune absence enregistrée pour l'instant." />
        ) : (
          <View style={styles.list}>
            {absencesQuery.data?.map((absence) => {
              const session = absence.session;
              const selected = selectedAbsence?.id === absence.id;
              const count = justifsByPresence.get(absence.id) ?? 0;
              return (
                <ListItem
                  key={absence.id}
                  title={session?.ue_code ?? "Séance"}
                  subtitle={`${formatDate(session?.jour)} • ${formatTimeRange(session?.start_time, session?.end_time)}`}
                  meta={`Statut: ${absence.status}${count > 0 ? ` • Justificatifs: ${count}` : ""}`}
                  right={
                    selected ? (
                      <Badge label="Sélectionnée" variant="success" />
                    ) : count > 0 ? (
                      <Badge label="Justifiée" variant="neutral" />
                    ) : undefined
                  }
                  onPress={() => {
                    setSelectedAbsence(absence);
                    setJustifType("MEDICAL");
                    setIntitule("");
                    setFichierRef(null);
                    setFileLabel("");
                    setActionMessage(null);
                    setDialogVisible(true);
                  }}
                  style={selected ? styles.selectedItem : undefined}
                />
              );
            })}
          </View>
        )}
      </Section>

      <Section title="Historique des justificatifs" description="Suivi des justificatifs : en attente, acceptés ou refusés.">
        {justifsQuery.loading ? <Text style={styles.info}>Chargement...</Text> : null}
        {justifsQuery.error ? <InlineMessage variant="error" message="Erreur lors du chargement des justificatifs." /> : null}
        {justifsQuery.data && justifsQuery.data.length === 0 ? (
          <EmptyState title="Aucun justificatif" description="Aucun justificatif déposé pour l'instant." />
        ) : (
          <View style={styles.list}>
            {justifsQuery.data?.map((justif) => {
              const statusLabel = decisionStatusLabel(justif.decision_status);
              const reason = justif.decision_comment?.trim();
              const reasonLine = reason ? `\nMotif refus: ${reason}` : "";
              return (
                <ListItem
                  key={justif.id}
                  title={justif.intitule}
                  subtitle={`Type: ${justif.justif_type} • Dépôt: ${formatDateTime(justif.date_depot)} • Statut: ${statusLabel}`}
                  meta={`Présence: ${justif.presence_id}${reasonLine}`}
                  right={<Badge label={statusLabel} variant={decisionStatusVariant(justif.decision_status)} />}
                />
              );
            })}
          </View>
        )}
      </Section>

      <Modal
        visible={dialogVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setDialogVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Justifier l'absence</Text>
              <Pressable onPress={() => setDialogVisible(false)} style={styles.modalClose}>
                <Text style={styles.modalCloseText}>Fermer</Text>
              </Pressable>
            </View>

            {selectedAbsence ? (
              <View style={styles.form}>
                <View style={styles.selectedCard}>
                  <Text style={styles.selectedTitle}>Absence sélectionnée</Text>
                  <Text style={styles.selectedLine}>UE: {selectedAbsence.session?.ue_code ?? "--"}</Text>
                  <Text style={styles.selectedLine}>
                    Séance: {formatDate(selectedAbsence.session?.jour)} • {formatTimeRange(selectedAbsence.session?.start_time, selectedAbsence.session?.end_time)}
                  </Text>
                </View>

                <View style={styles.chips}>
                  {JUSTIF_TYPES.map((item) => {
                    const active = item.value === justifType;
                    return (
                      <Pressable
                        key={item.value}
                        onPress={() => setJustifType(item.value)}
                        style={[styles.chip, active ? styles.chipActive : null]}
                      >
                        <Text style={[styles.chipText, active ? styles.chipTextActive : null]}>{item.label}</Text>
                      </Pressable>
                    );
                  })}
                </View>

                <TextField
                  label="Motif"
                  value={intitule}
                  onChangeText={setIntitule}
                  placeholder="Ex: Certificat médical du 12/03"
                />

                <View style={styles.fileActions}>
                  <Button
                    label="Choisir PDF/Photo"
                    variant="secondary"
                    onPress={() => {
                      void pickFromFiles();
                    }}
                    loading={pickerLoading === "file"}
                  />
                  <Button
                    label="Prendre une photo"
                    variant="secondary"
                    onPress={() => {
                      void takePhoto();
                    }}
                    loading={pickerLoading === "camera"}
                  />
                  <Button
                    label="Retirer le fichier"
                    variant="ghost"
                    onPress={() => {
                      setFichierRef(null);
                      setFileLabel("");
                      setActionMessage(null);
                    }}
                    disabled={!fichierRef}
                  />
                </View>

                {fileLabel ? <Text style={styles.fileLabel}>Fichier: {fileLabel}</Text> : null}
                {actionMessage ? <InlineMessage variant={actionMessage.variant} message={actionMessage.message} /> : null}

                <Button
                  label={submitting ? "Envoi..." : "Envoyer le justificatif"}
                  onPress={() => {
                    void handleSubmit();
                  }}
                  loading={submitting}
                  full
                />
              </View>
            ) : (
              <Text style={styles.info}>Aucune absence sélectionnée.</Text>
            )}
          </View>
        </View>
      </Modal>

      <Button
        label="Actualiser"
        variant="secondary"
        onPress={() => {
          void absencesQuery.reload();
          void justifsQuery.reload();
        }}
      />
    </Screen>
  );
}

function decisionStatusLabel(status?: string) {
  if (status === "APPROVED") return "Acceptée";
  if (status === "REJECTED") return "Refusée";
  return "En attente";
}

function decisionStatusVariant(status?: string): "warning" | "success" | "danger" | "neutral" {
  if (status === "APPROVED") return "success";
  if (status === "REJECTED") return "danger";
  return "warning";
}

const styles = StyleSheet.create({
  info: { fontFamily: theme.typography.body, color: theme.colors.muted, fontSize: 12 },
  list: { gap: theme.spacing.sm },
  form: { gap: theme.spacing.sm },
  selectedItem: {
    borderColor: "#2dd4bf",
    backgroundColor: "#f0fdfa"
  },
  selectedCard: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surfaceSoft,
    padding: theme.spacing.sm,
    gap: 4
  },
  selectedTitle: {
    fontFamily: theme.typography.bodySemiBold,
    fontSize: 13,
    color: theme.colors.text
  },
  selectedLine: {
    fontFamily: theme.typography.body,
    fontSize: 12,
    color: theme.colors.text
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8
  },
  chip: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 999,
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: theme.colors.surface
  },
  chipActive: {
    borderColor: theme.colors.primary,
    backgroundColor: "rgba(15, 118, 110, 0.12)"
  },
  chipText: {
    fontFamily: theme.typography.bodySemiBold,
    fontSize: 12,
    color: theme.colors.text
  },
  chipTextActive: {
    color: theme.colors.primary
  },
  fileActions: {
    gap: 8
  },
  fileLabel: {
    fontFamily: theme.typography.body,
    fontSize: 12,
    color: theme.colors.muted
  },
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
  }
});
