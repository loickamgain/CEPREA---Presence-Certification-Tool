import React, { ReactNode, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getUnreadCount, listMessages, markMessageRead } from "../../api/messages";
import { Badge } from "../../components/ui/Badge";
import { Section } from "../../components/ui/Section";

function formatDate(value?: string | null) {
  if (!value) return "-";
  console.assert(typeof value === "string", "[Inbox] value doit être une string");
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("fr-BE");
}

function formatShortDate(value?: string | null) {
  if (!value) return "-";
  console.assert(typeof value === "string", "[Inbox] value doit être une string");
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("fr-BE", {
    day: "2-digit",
    month: "short",
  });
}

function toLocalDateKey(date: Date) {
  console.assert(date instanceof Date && !Number.isNaN(date.getTime()), "[Inbox] date invalide");
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDayLabel(value?: string | null) {
  if (!value) return "Date inconnue";
  console.assert(typeof value === "string", "[Inbox] value doit être une string");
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
    year: "numeric",
  });

  if (dateKey === todayKey) return `Aujourd'hui — ${base}`;
  if (dateKey === yesterdayKey) return `Hier — ${base}`;
  return base;
}

type MessageMeta = {
  label: string;
  category: string;
  variant: "default" | "success" | "warn" | "danger" | "neutral";
  icon: ReactNode;
};

const ICON_CLASS = "h-4 w-4";

function IconSearch() {
  return (
    <svg className={ICON_CLASS} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="11" cy="11" r="6" stroke="currentColor" strokeWidth="1.6" />
      <path d="M16.5 16.5l4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function IconShield() {
  return (
    <svg className={ICON_CLASS} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 3l7 3v6c0 5-3.5 8-7 9-3.5-1-7-4-7-9V6l7-3z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M9.5 12.5l2 2 3.5-3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function IconBook() {
  return (
    <svg className={ICON_CLASS} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M5 4h10a3 3 0 013 3v12H8a3 3 0 00-3 3V4z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M5 18h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function IconClock() {
  return (
    <svg className={ICON_CLASS} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="1.5" />
      <path d="M12 8v5l3 2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function IconBell() {
  return (
    <svg className={ICON_CLASS} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M6 17h12l-1.5-2V11a4.5 4.5 0 00-9 0v4L6 17z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M10 19a2 2 0 004 0" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

const MESSAGE_TYPE_META: Record<string, MessageMeta> = {
  ACCOUNT_REQUEST_PENDING_ADMIN_ACTION: {
    label: "Demande d’inscription",
    category: "Administration",
    variant: "warn",
    icon: <IconShield />,
  },
  UE_STUDENT_ENROLLMENT_NOTICE: {
    label: "Inscription UE",
    category: "Unités d'enseignement",
    variant: "default",
    icon: <IconBook />,
  },
  UE_PROF_ASSIGNMENT_NOTICE: {
    label: "Affectation UE",
    category: "Unités d'enseignement",
    variant: "default",
    icon: <IconBook />,
  },
  JUSTIFICATION_SUBMITTED_TO_PROFESSOR: {
    label: "Justification à traiter",
    category: "Justifications",
    variant: "warn",
    icon: <IconClock />,
  },
  JUSTIFICATION_APPROVED: {
    label: "Justification validée",
    category: "Justifications",
    variant: "success",
    icon: <IconBell />,
  },
  JUSTIFICATION_REJECTED: {
    label: "Justification refusée",
    category: "Justifications",
    variant: "danger",
    icon: <IconBell />,
  },
  ABSENCE_AUTO_RECORDED: {
    label: "Absence enregistrée",
    category: "Présences",
    variant: "warn",
    icon: <IconClock />,
  },
  AUTO_EXCUSE_PARALLELE: {
    label: "Présence excusée (auto)",
    category: "Présences",
    variant: "warn",
    icon: <IconClock />,
  },
  AUTO_EXCUSE_PARALLELE_STUDENT: {
    label: "Conflit d'horaire",
    category: "Présences",
    variant: "warn",
    icon: <IconClock />,
  },
  WELCOME_ACCOUNT_ACTIVATED: {
    label: "Compte activé",
    category: "Compte",
    variant: "success",
    icon: <IconBell />,
  },
};

function getMessageMeta(messageType: string | null | undefined): MessageMeta {
  const key = (messageType ?? "").trim();
  if (key && MESSAGE_TYPE_META[key]) {
    return MESSAGE_TYPE_META[key];
  }
  return {
    label: key || "Notification",
    category: "Autre",
    variant: "neutral",
    icon: <IconBell />,
  };
}

type MessageRow = {
  id: string;
  message_type: string;
  title: string;
  body: string;
  created_at: string;
  read_at?: string | null;
};

export default function InboxPage() {
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState("Toutes");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedMessage, setSelectedMessage] = useState<MessageRow | null>(null);
  const queryClient = useQueryClient();

  const unreadCountQuery = useQuery({
    queryKey: ["messages", "unread-count"],
    queryFn: getUnreadCount,
  });

  const messagesQuery = useQuery({
    queryKey: ["messages", { unreadOnly }],
    queryFn: () => listMessages({ unread_only: unreadOnly }),
  });

  const markReadMutation = useMutation({
    mutationFn: markMessageRead,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["messages"] });
      queryClient.invalidateQueries({ queryKey: ["messages", "unread-count"] });
      setSelectedMessage((prev) => (prev && prev.id === data.id ? { ...prev, read_at: data.read_at } : prev));
    },
  });

  const handleSelectMessage = (row: MessageRow) => {
    setSelectedMessage(row);
    if (!row.read_at) {
      markReadMutation.mutate(row.id);
    }
  };

  const rows = useMemo(() => {
    const data = messagesQuery.data ?? [];
    console.assert(Array.isArray(data), "[Inbox] messagesQuery.data doit être un tableau");
    return data as MessageRow[];
  }, [messagesQuery.data]);

  const filteredRows = useMemo(() => {
    let filtered = rows;
    if (categoryFilter !== "Toutes") {
      filtered = filtered.filter((row) => getMessageMeta(row.message_type).category === categoryFilter);
    }
    const query = searchTerm.trim().toLowerCase();
    if (query) {
      filtered = filtered.filter((row) => {
        const meta = getMessageMeta(row.message_type);
        return (
          row.title.toLowerCase().includes(query) ||
          row.body.toLowerCase().includes(query) ||
          meta.label.toLowerCase().includes(query) ||
          meta.category.toLowerCase().includes(query)
        );
      });
    }
    return filtered;
  }, [rows, categoryFilter, searchTerm]);

  const groupedRows = useMemo(() => {
    const groups: { key: string; label: string; rows: MessageRow[] }[] = [];
    const byKey: Record<string, { key: string; label: string; rows: MessageRow[] }> = {};

    for (const row of filteredRows) {
      const date = new Date(row.created_at);
      const key = Number.isNaN(date.getTime()) ? "unknown" : toLocalDateKey(date);
      if (!byKey[key]) {
        const label = key === "unknown" ? "Date inconnue" : formatDayLabel(row.created_at);
        const group = { key, label, rows: [] as MessageRow[] };
        byKey[key] = group;
        groups.push(group);
      }
      byKey[key].rows.push(row);
    }

    return groups;
  }, [filteredRows]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    rows.forEach((row) => set.add(getMessageMeta(row.message_type).category));
    return ["Toutes", ...Array.from(set).sort((a, b) => a.localeCompare(b, "fr-BE"))];
  }, [rows]);

  const selectedMeta = selectedMessage ? getMessageMeta(selectedMessage.message_type) : null;

  return (
    <div className="space-y-6">
      <Section
        title="Boîte de réception"
        description="Notifications, alertes et informations liées à votre compte."
        actions={(
          <div className="flex flex-wrap items-center gap-3 text-sm text-slate-600">
            <Badge variant="neutral">Non lus : {unreadCountQuery.data?.count ?? 0}</Badge>
            <label className="inbox-toggle">
              <input
                type="checkbox"
                checked={unreadOnly}
                onChange={(e) => setUnreadOnly(e.target.checked)}
              />
              Uniquement non lus
            </label>
          </div>
        )}
      >
        {groupedRows.length === 0 ? (
          <div className="surface-soft p-6 text-sm text-slate-600">
            <div className="text-base font-semibold text-slate-700">Rien à afficher</div>
            <div className="mt-1">Aucun message pour le moment.</div>
          </div>
        ) : (
          <div className="inbox-shell">
            <div className="inbox-grid">
              <div className="inbox-panel">
                <div className="inbox-toolbar">
                  <div className="inbox-search">
                    <IconSearch />
                    <input
                      type="text"
                      placeholder="Rechercher un message"
                      value={searchTerm}
                      onChange={(event) => setSearchTerm(event.target.value)}
                    />
                  </div>
                  <div className="inbox-filter">
                    <span>Catégorie</span>
                    <select
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value)}
                    >
                      {categories.map((category) => (
                        <option key={category} value={category}>{category}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {groupedRows.map((group) => (
                  <div key={group.key} className="inbox-group">
                    <div className="inbox-group-header">
                      <span className="font-medium text-slate-700">{group.label}</span>
                      <span>{group.rows.length} message(s)</span>
                    </div>
                    <div className="inbox-items">
                      {group.rows.map((row) => {
                        const meta = getMessageMeta(row.message_type);
                        const isUnread = !row.read_at;
                        const isActive = selectedMessage?.id === row.id;
                        return (
                          <button
                            type="button"
                            key={row.id}
                            className={`inbox-item ${isUnread ? "is-unread" : ""} ${isActive ? "is-active" : ""}`}
                            onClick={() => handleSelectMessage(row)}
                            aria-pressed={isActive}
                          >
                            <div className="inbox-item-left">
                              <span className={`inbox-dot ${isUnread ? "is-unread" : ""}`} />
                              <div className="inbox-avatar">{meta.icon}</div>
                            </div>
                            <div>
                              <div className="inbox-item-title">
                                <span>{row.title || meta.label}</span>
                                <span className="inbox-item-date">{formatShortDate(row.created_at)}</span>
                              </div>
                              <div className="inbox-item-meta">
                                <span>{meta.label}</span>
                                <Badge variant={meta.variant}>{meta.category}</Badge>
                              </div>
                              <div className="inbox-item-preview">{row.body}</div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              <div className="inbox-detail">
                {selectedMessage ? (
                  <>
                    <div className="inbox-detail-header">
                      <div>
                        <div className="inbox-detail-title">{selectedMessage.title || selectedMeta?.label}</div>
                        <div className="inbox-detail-meta">
                          <span>{formatDate(selectedMessage.created_at)}</span>
                          {selectedMeta ? (
                            <Badge variant={selectedMeta.variant}>{selectedMeta.category}</Badge>
                          ) : null}
                          <span className="text-xs text-slate-400">{selectedMessage.message_type}</span>
                        </div>
                      </div>
                      <button
                        className="btn btn-secondary btn-sm"
                        disabled={Boolean(selectedMessage.read_at) || markReadMutation.isPending}
                        onClick={() => markReadMutation.mutate(selectedMessage.id)}
                      >
                        {selectedMessage.read_at ? "Déjà lu" : "Marquer comme lu"}
                      </button>
                    </div>
                    <div className="inbox-detail-body">{selectedMessage.body}</div>
                  </>
                ) : (
                  <div className="inbox-empty">
                    <div className="text-lg font-semibold text-slate-700">Sélectionnez un message</div>
                    <p>Choisissez un message dans la liste pour afficher son contenu.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </Section>
    </div>
  );
}
