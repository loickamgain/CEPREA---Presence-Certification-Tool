import { useCallback, useMemo, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Screen } from "../../components/ui/Screen";
import { Section } from "../../components/ui/Section";
import { Badge } from "../../components/ui/Badge";
import { InlineMessage } from "../../components/ui/InlineMessage";
import { TextField } from "../../components/ui/TextField";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { theme } from "../../theme";
import { useApiQuery } from "../../hooks/useApiQuery";
import { getUnreadCount, listMessages, markMessageRead } from "../../services/messagesService";
import type { MessageOut } from "../../types/messages";
import { formatDateTime } from "../../utils/format";
import { getApiErrorMessage } from "../../utils/apiError";

function formatShortDate(value?: string | null) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("fr-BE", { day: "2-digit", month: "short" });
}

function toLocalDateKey(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDayLabel(value?: string | null) {
  if (!value) return "Date inconnue";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date inconnue";

  const today = new Date();
  const todayKey = toLocalDateKey(today);
  const dateKey = toLocalDateKey(date);

  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const yesterdayKey = toLocalDateKey(yesterday);

  const base = date.toLocaleDateString("fr-BE", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric"
  });

  if (dateKey === todayKey) return `Aujourd'hui — ${base}`;
  if (dateKey === yesterdayKey) return `Hier — ${base}`;
  return base;
}

type MessageMeta = {
  label: string;
  category: string;
  variant: "neutral" | "success" | "warning" | "danger";
  icon: keyof typeof Ionicons.glyphMap;
};

const MESSAGE_TYPE_META: Record<string, MessageMeta> = {
  ACCOUNT_REQUEST_PENDING_ADMIN_ACTION: {
    label: "Demande d’inscription",
    category: "Administration",
    variant: "warning",
    icon: "shield-checkmark-outline"
  },
  UE_STUDENT_ENROLLMENT_NOTICE: {
    label: "Inscription UE",
    category: "Unités d'enseignement",
    variant: "neutral",
    icon: "book-outline"
  },
  UE_PROF_ASSIGNMENT_NOTICE: {
    label: "Affectation UE",
    category: "Unités d'enseignement",
    variant: "neutral",
    icon: "book-outline"
  },
  JUSTIFICATION_SUBMITTED_TO_PROFESSOR: {
    label: "Justification à traiter",
    category: "Justifications",
    variant: "warning",
    icon: "time-outline"
  },
  JUSTIFICATION_APPROVED: {
    label: "Justification validée",
    category: "Justifications",
    variant: "success",
    icon: "notifications-outline"
  },
  JUSTIFICATION_REJECTED: {
    label: "Justification refusée",
    category: "Justifications",
    variant: "danger",
    icon: "notifications-outline"
  },
  ABSENCE_AUTO_RECORDED: {
    label: "Absence enregistrée",
    category: "Présences",
    variant: "warning",
    icon: "time-outline"
  },
  AUTO_EXCUSE_PARALLELE: {
    label: "Présence excusée (auto)",
    category: "Présences",
    variant: "warning",
    icon: "time-outline"
  },
  AUTO_EXCUSE_PARALLELE_STUDENT: {
    label: "Conflit d'horaire",
    category: "Présences",
    variant: "warning",
    icon: "time-outline"
  },
  WELCOME_ACCOUNT_ACTIVATED: {
    label: "Compte activé",
    category: "Compte",
    variant: "success",
    icon: "notifications-outline"
  }
};

function getMessageMeta(messageType?: string | null): MessageMeta {
  const key = (messageType ?? "").trim();
  if (key && MESSAGE_TYPE_META[key]) return MESSAGE_TYPE_META[key];
  return {
    label: key || "Notification",
    category: "Autre",
    variant: "neutral",
    icon: "notifications-outline"
  };
}

export default function InboxScreen() {
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState("Toutes");
  const [searchTerm, setSearchTerm] = useState("");
  const [openedMessage, setOpenedMessage] = useState<MessageOut | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const unreadCountQuery = useApiQuery(getUnreadCount, []);
  const loadMessages = useCallback(() => listMessages({ unread_only: unreadOnly }), [unreadOnly]);
  const messagesQuery = useApiQuery(loadMessages, [unreadOnly]);

  const rows = useMemo(() => messagesQuery.data ?? [], [messagesQuery.data]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    rows.forEach((row) => set.add(getMessageMeta(row.message_type).category));
    return ["Toutes", ...Array.from(set).sort((a, b) => a.localeCompare(b, "fr-BE"))];
  }, [rows]);

  const filteredRows = useMemo(() => {
    let filtered = rows;
    if (categoryFilter !== "Toutes") {
      filtered = filtered.filter((row) => getMessageMeta(row.message_type).category === categoryFilter);
    }
    const query = searchTerm.trim().toLowerCase();
    if (query) {
      filtered = filtered.filter((row) => {
        const meta = getMessageMeta(row.message_type);
        const title = typeof row.title === "string" ? row.title : "";
        const body = typeof row.body === "string" ? row.body : "";
        return (
          title.toLowerCase().includes(query) ||
          body.toLowerCase().includes(query) ||
          meta.label.toLowerCase().includes(query) ||
          meta.category.toLowerCase().includes(query)
        );
      });
    }
    return filtered;
  }, [rows, categoryFilter, searchTerm]);

  const groupedRows = useMemo(() => {
    const groups: { key: string; label: string; rows: MessageOut[] }[] = [];
    const byKey: Record<string, { key: string; label: string; rows: MessageOut[] }> = {};

    for (const row of filteredRows) {
      const date = new Date(row.created_at);
      const key = Number.isNaN(date.getTime()) ? "unknown" : toLocalDateKey(date);
      if (!byKey[key]) {
        const label = key === "unknown" ? "Date inconnue" : formatDayLabel(row.created_at);
        const group = { key, label, rows: [] as MessageOut[] };
        byKey[key] = group;
        groups.push(group);
      }
      byKey[key].rows.push(row);
    }

    return groups;
  }, [filteredRows]);

  const openedMeta = openedMessage ? getMessageMeta(openedMessage.message_type) : null;

  const handleSelectMessage = async (message: MessageOut) => {
    setOpenedMessage(message);
    if (!message.read_at) {
      try {
        setActionError(null);
        const updated = await markMessageRead(String(message.id));
        setOpenedMessage((prev) => (prev && prev.id === updated.id ? { ...prev, read_at: updated.read_at } : prev));
        await messagesQuery.reload();
        await unreadCountQuery.reload();
      } catch (err) {
        setActionError(getApiErrorMessage(err, "Impossible de marquer le message comme lu."));
      }
    }
  };

  return (
    <Screen>
      <Section
        title="Boîte de réception"
        description="Notifications, alertes et informations liées à votre compte."
      >
        <View style={styles.toolbar}>
          <TextField
            label="Recherche"
            value={searchTerm}
            onChangeText={setSearchTerm}
            placeholder="Rechercher un message"
          />
          <View style={styles.toggleRow}>
            <View style={styles.badgeRow}>
              <Badge label={`Non lus : ${unreadCountQuery.data ?? 0}`} variant="neutral" />
            </View>
            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Uniquement non lus</Text>
              <Switch
                value={unreadOnly}
                onValueChange={setUnreadOnly}
                trackColor={{ false: "#e2e8f0", true: "#a7f3d0" }}
                thumbColor={unreadOnly ? theme.colors.primary : "#94a3b8"}
              />
            </View>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
            {categories.map((category) => {
              const active = categoryFilter === category;
              return (
                <Pressable
                  key={category}
                  onPress={() => {
                    setCategoryFilter((prev) => (prev === category ? "Toutes" : category));
                  }}
                  style={[styles.chip, active ? styles.chipActive : null]}
                >
                  <Text style={[styles.chipText, active ? styles.chipTextActive : null]}>{category}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {messagesQuery.loading ? <Text style={styles.info}>Chargement...</Text> : null}
        {messagesQuery.error ? <InlineMessage variant="error" message="Erreur lors du chargement des messages." /> : null}
        {actionError ? <InlineMessage variant="error" message={actionError} /> : null}

        {groupedRows.length === 0 ? (
          <Card>
            <Text style={styles.emptyTitle}>Rien à afficher</Text>
            <Text style={styles.emptyText}>Aucun message pour le moment.</Text>
          </Card>
        ) : (
          <View style={styles.list}>
            {groupedRows.map((group) => (
              <View key={group.key} style={styles.group}>
                <Text style={styles.groupTitle}>{group.label}</Text>
                <View style={styles.groupList}>
                  {group.rows.map((row) => {
                    const meta = getMessageMeta(row.message_type);
                    const isUnread = !row.read_at;
                    const isActive = openedMessage?.id === row.id;

                    return (
                      <Pressable
                        key={row.id}
                        style={[styles.messageCard, isUnread ? styles.messageUnread : null, isActive ? styles.messageActive : null]}
                        onPress={() => handleSelectMessage(row)}
                      >
                        <View style={styles.messageLeft}>
                          <View style={[styles.dot, isUnread ? styles.dotUnread : null]} />
                          <View style={styles.iconCircle}>
                            <Ionicons name={meta.icon} size={16} color={theme.colors.primary} />
                          </View>
                        </View>
                        <View style={styles.messageBody}>
                          <View style={styles.messageHeader}>
                            <Text style={styles.messageTitle}>{row.title || meta.label}</Text>
                            <Text style={styles.messageDate}>{formatShortDate(row.created_at)}</Text>
                          </View>
                          <View style={styles.messageMeta}>
                            <Text style={styles.messageMetaText}>{meta.label}</Text>
                            <Badge label={meta.category} variant={meta.variant} />
                          </View>
                          <Text numberOfLines={2} style={styles.messagePreview}>{row.body}</Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ))}
          </View>
        )}
      </Section>

      <Button label="Actualiser" variant="secondary" onPress={() => {
        void messagesQuery.reload();
        void unreadCountQuery.reload();
      }} />

      <Modal
        visible={Boolean(openedMessage)}
        transparent
        animationType="fade"
        onRequestClose={() => setOpenedMessage(null)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable style={styles.modalDismissArea} onPress={() => setOpenedMessage(null)} />
          <View style={styles.modalContainer}>
            <Card style={styles.detailCard}>
              <View style={styles.detailHeader}>
                <Text style={styles.detailTitle}>{openedMessage?.title || openedMeta?.label}</Text>
                {openedMeta ? <Badge label={openedMeta.category} variant={openedMeta.variant} /> : null}
              </View>
              <Text style={styles.detailMeta}>
                {openedMessage ? formatDateTime(openedMessage.created_at) : ""}
              </Text>
              <Text style={styles.detailBody}>{openedMessage?.body ?? ""}</Text>
              <Button label="Fermer" variant="secondary" onPress={() => setOpenedMessage(null)} full />
            </Card>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  toolbar: { gap: theme.spacing.sm },
  toggleRow: { gap: 8 },
  badgeRow: { alignSelf: "flex-start" },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12
  },
  switchLabel: {
    fontFamily: theme.typography.body,
    fontSize: 12,
    color: theme.colors.muted
  },
  filterRow: { gap: 8 },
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
  chipTextActive: { color: theme.colors.primary },
  info: { fontFamily: theme.typography.body, color: theme.colors.muted, fontSize: 12 },
  list: { gap: theme.spacing.md },
  group: { gap: 8 },
  groupTitle: {
    fontFamily: theme.typography.bodySemiBold,
    fontSize: 12,
    color: theme.colors.muted
  },
  groupList: { gap: 8 },
  messageCard: {
    flexDirection: "row",
    gap: 10,
    padding: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.colors.surface
  },
  messageUnread: {
    borderColor: "#fde68a",
    backgroundColor: "#fff7ed"
  },
  messageActive: {
    borderColor: theme.colors.primary,
    backgroundColor: "rgba(15, 118, 110, 0.08)"
  },
  messageLeft: { alignItems: "center", gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 999, backgroundColor: "#cbd5e1" },
  dotUnread: { backgroundColor: theme.colors.accent },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.surface
  },
  messageBody: { flex: 1, gap: 4 },
  messageHeader: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  messageTitle: {
    fontFamily: theme.typography.bodySemiBold,
    fontSize: 13,
    color: theme.colors.text,
    flex: 1
  },
  messageDate: { fontSize: 11, color: "#94a3b8" },
  messageMeta: { flexDirection: "row", alignItems: "center", gap: 8 },
  messageMetaText: { fontSize: 11, color: theme.colors.muted },
  messagePreview: { fontSize: 12, color: theme.colors.muted },
  emptyTitle: {
    fontFamily: theme.typography.bodySemiBold,
    fontSize: 14,
    color: theme.colors.text
  },
  emptyText: { fontFamily: theme.typography.body, fontSize: 12, color: theme.colors.muted },
  detailCard: { gap: 10 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(2, 6, 23, 0.5)",
    justifyContent: "center",
    paddingHorizontal: theme.spacing.lg
  },
  modalDismissArea: {
    ...StyleSheet.absoluteFillObject
  },
  modalContainer: {
    zIndex: 1
  },
  detailHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  detailTitle: { fontFamily: theme.typography.displayBold, fontSize: 16, color: theme.colors.text },
  detailMeta: { fontFamily: theme.typography.body, fontSize: 12, color: theme.colors.muted },
  detailBody: { fontFamily: theme.typography.body, fontSize: 13, color: theme.colors.text }
});
