import { useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { EmptyState } from "../ui/EmptyState";
import { InlineMessage } from "../ui/InlineMessage";
import { ListItem } from "../ui/ListItem";
import { Screen } from "../ui/Screen";
import { Section } from "../ui/Section";
import { theme } from "../../theme";
import { formatTimeRange } from "../../utils/format";
import {
  addMonths,
  buildMonthDays,
  filterSessionsForMonth,
  formatCalendarDateKey,
  formatCalendarDayLabel,
  formatCalendarMonthLabel,
  getTodayCalendarKey,
  groupSessionsByDay,
  startOfMonth,
  type CalendarSessionLike
} from "../../utils/sessionCalendar";

type MonthlySessionsAgendaProps<T extends CalendarSessionLike> = {
  title: string;
  description: string;
  loading: boolean;
  hasError: boolean;
  sessions?: T[] | null;
  emptyStateTitle: string;
  emptyStateDescription: string;
  onReload: () => void | Promise<void>;
  renderSessionActions?: (session: T) => React.ReactNode;
};

export function MonthlySessionsAgenda<T extends CalendarSessionLike>({
  title,
  description,
  loading,
  hasError,
  sessions,
  emptyStateTitle,
  emptyStateDescription,
  onReload,
  renderSessionActions
}: MonthlySessionsAgendaProps<T>) {
  const [selectedMonth, setSelectedMonth] = useState(() => startOfMonth(new Date()));

  const allSessions = sessions ?? [];
  const monthSessions = useMemo(
    () => filterSessionsForMonth(allSessions, selectedMonth),
    [allSessions, selectedMonth]
  );
  const sessionsByDay = useMemo(() => groupSessionsByDay(monthSessions), [monthSessions]);
  const monthDays = useMemo(
    () =>
      buildMonthDays(selectedMonth).filter((day) => {
        const dayKey = formatCalendarDateKey(day);
        return (sessionsByDay[dayKey] ?? []).length > 0;
      }),
    [selectedMonth, sessionsByDay]
  );
  const monthLabel = useMemo(() => formatCalendarMonthLabel(selectedMonth), [selectedMonth]);
  const todayKey = useMemo(() => getTodayCalendarKey(), []);

  return (
    <Screen>
      <Section title={title} description={description}>
        <Card style={styles.monthCard}>
          <View style={styles.monthHeader}>
            <Button
              label="Précédent"
              variant="ghost"
              onPress={() => setSelectedMonth((current) => addMonths(current, -1))}
              style={styles.monthButton}
            />
            <View style={styles.monthTexts}>
              <Text style={styles.monthTitle}>{monthLabel}</Text>
              <Text style={styles.monthMeta}>
                {monthSessions.length} session{monthSessions.length > 1 ? "s" : ""} planifiée
                {monthSessions.length > 1 ? "s" : ""} sur le mois
              </Text>
            </View>
            <Button
              label="Suivant"
              variant="ghost"
              onPress={() => setSelectedMonth((current) => addMonths(current, 1))}
              style={styles.monthButton}
            />
          </View>
        </Card>

        {loading ? <Text style={styles.info}>Chargement...</Text> : null}
        {hasError ? <InlineMessage variant="error" message="Erreur lors du chargement des sessions." /> : null}

        {!loading && !hasError && allSessions.length === 0 ? (
          <EmptyState title={emptyStateTitle} description={emptyStateDescription} />
        ) : (
          <View style={styles.daysList}>
            {!loading && !hasError && allSessions.length > 0 && monthSessions.length === 0 ? (
              <Text style={styles.emptyMonth}>Aucune session planifiée pour ce mois.</Text>
            ) : null}

            {monthDays.map((day) => {
              const dayKey = formatCalendarDateKey(day);
              const daySessions = sessionsByDay[dayKey] ?? [];
              const isToday = dayKey === todayKey;

              return (
                <Card key={dayKey} style={[styles.dayCard, isToday ? styles.dayCardToday : null]}>
                  <View style={styles.dayHeader}>
                    <View style={styles.dayTexts}>
                      <Text style={styles.dayTitle}>{formatCalendarDayLabel(day)}</Text>
                      <Text style={styles.dayMeta}>{isToday ? "Aujourd'hui" : "Journée du calendrier"}</Text>
                    </View>
                    <Badge
                      label={`${daySessions.length} session${daySessions.length > 1 ? "s" : ""}`}
                      variant={isToday ? "success" : "warning"}
                    />
                  </View>

                  <View style={styles.sessionList}>
                    {daySessions.map((session) => (
                      <ListItem
                        key={session.id}
                        title={session.ue_code}
                        subtitle={formatTimeRange(session.start_time, session.end_time)}
                        meta={session.location_nom ? `${session.session_type} • ${session.location_nom}` : `${session.session_type} • Lieu non défini`}
                        right={
                          <View style={styles.sessionRight}>
                            <Badge
                              label={session.is_distance ? "Distance" : "Présentiel"}
                              variant={session.is_distance ? "warning" : "success"}
                            />
                            {renderSessionActions ? renderSessionActions(session) : null}
                          </View>
                        }
                      />
                    ))}
                  </View>
                </Card>
              );
            })}
          </View>
        )}
      </Section>

      <Button label="Actualiser" variant="secondary" onPress={onReload} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  monthCard: {
    paddingVertical: theme.spacing.sm
  },
  monthHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.xs
  },
  monthButton: {
    minWidth: 96
  },
  monthTexts: {
    flex: 1,
    alignItems: "center",
    gap: 4
  },
  monthTitle: {
    fontFamily: theme.typography.display,
    fontSize: 20,
    color: theme.colors.text,
    textAlign: "center"
  },
  monthMeta: {
    fontFamily: theme.typography.body,
    fontSize: 12,
    color: theme.colors.muted,
    textAlign: "center"
  },
  info: {
    fontFamily: theme.typography.body,
    color: theme.colors.muted,
    fontSize: 12
  },
  daysList: {
    gap: theme.spacing.md
  },
  emptyMonth: {
    fontFamily: theme.typography.body,
    color: theme.colors.muted,
    fontSize: 12
  },
  dayCard: {
    gap: theme.spacing.sm
  },
  dayCardToday: {
    borderColor: "#99f6e4",
    backgroundColor: "#f0fdfa"
  },
  dayHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: theme.spacing.md
  },
  dayTexts: {
    flex: 1,
    gap: 4
  },
  dayTitle: {
    fontFamily: theme.typography.display,
    fontSize: 16,
    color: theme.colors.text
  },
  dayMeta: {
    fontFamily: theme.typography.body,
    fontSize: 12,
    color: theme.colors.muted
  },
  sessionList: {
    gap: theme.spacing.sm
  },
  sessionRight: {
    alignItems: "flex-end",
    gap: theme.spacing.xs
  }
});
