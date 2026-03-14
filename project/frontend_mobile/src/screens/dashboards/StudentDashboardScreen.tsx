import { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Screen } from "../../components/ui/Screen";
import { PageHeader } from "../../components/ui/PageHeader";
import { Section } from "../../components/ui/Section";
import { StatCard } from "../../components/ui/StatCard";
import { EmptyState } from "../../components/ui/EmptyState";
import { InlineMessage } from "../../components/ui/InlineMessage";
import { Button } from "../../components/ui/Button";
import { QuickActionTile } from "../../components/ui/QuickActionTile";
import { Badge } from "../../components/ui/Badge";
import { ListItem } from "../../components/ui/ListItem";
import { theme } from "../../theme";
import { useApiQuery } from "../../hooks/useApiQuery";
import { studentGetMyUes, studentGetPresences, studentGetSessions } from "../../services/studentService";
import type { StudentStackParamList } from "../../types/navigation";
import { formatDate, formatTimeRange } from "../../utils/format";

export default function StudentDashboardScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<StudentStackParamList>>();

  const sessionsQuery = useApiQuery(studentGetSessions, []);
  const uesQuery = useApiQuery(studentGetMyUes, []);
  const presencesQuery = useApiQuery(studentGetPresences, []);

  const nextSessions = useMemo(() => {
    const data = sessionsQuery.data ?? [];
    return [...data]
      .sort((a, b) => new Date(a.jour).getTime() - new Date(b.jour).getTime())
      .slice(0, 5);
  }, [sessionsQuery.data]);

  return (
    <Screen>
      <PageHeader
        kicker="CEPREA - Étudiant"
        title="Tableau de bord"
        subtitle="Suivi rapide de vos sessions, présences et UE en cours."
      />

      <Section title="Indicateurs" description="Aperçu synthétique de votre parcours.">
        {sessionsQuery.loading || uesQuery.loading || presencesQuery.loading ? (
          <Text style={styles.info}>Chargement...</Text>
        ) : null}
        {sessionsQuery.error || uesQuery.error || presencesQuery.error ? (
          <InlineMessage variant="error" message="Erreur lors du chargement des données." />
        ) : null}
        <View style={styles.statsGrid}>
          <View style={styles.statCell}>
            <StatCard
              label="UE suivies"
              value={uesQuery.data?.length ?? 0}
              icon={<Ionicons name="book-outline" size={18} color={theme.colors.primary} />}
              meta="Mise à jour instantanée"
            />
          </View>
          <View style={styles.statCell}>
            <StatCard
              label="Sessions planifiées"
              value={sessionsQuery.data?.length ?? 0}
              icon={<Ionicons name="calendar-outline" size={18} color={theme.colors.primary} />}
              meta="Mise à jour instantanée"
            />
          </View>
          <View style={styles.statCell}>
            <StatCard
              label="Présences enregistrées"
              value={presencesQuery.data?.length ?? 0}
              icon={<Ionicons name="checkbox-outline" size={18} color={theme.colors.primary} />}
              meta="Mise à jour instantanée"
            />
          </View>
        </View>
      </Section>

      <Section title="Prochaines sessions" description="Les prochaines sessions planifiées.">
        {sessionsQuery.loading ? <Text style={styles.info}>Chargement...</Text> : null}
        {sessionsQuery.error ? <InlineMessage variant="error" message="Erreur lors du chargement." /> : null}
        {nextSessions.length === 0 ? (
          <EmptyState title="Aucune session" description="Votre calendrier est vide pour le moment." />
        ) : (
          <View style={styles.list}>
            {nextSessions.map((session) => (
              <ListItem
                key={session.id}
                title={session.ue_code}
                subtitle={`${formatDate(session.jour)} • ${formatTimeRange(session.start_time, session.end_time)}`}
                right={<Badge label={session.session_type} />}
              />
            ))}
          </View>
        )}
      </Section>

      <Section title="Accès rapide" description="Actions essentielles pour votre suivi.">
        <View style={styles.quickGrid}>
          <View style={styles.quickCell}>
            <QuickActionTile label="Mes UE" icon="book-outline" onPress={() => navigation.navigate("StudentUesMy")} />
          </View>
          <View style={styles.quickCell}>
            <QuickActionTile
              label="Mes sessions"
              icon="calendar-outline"
              onPress={() => navigation.navigate("StudentSessions")}
            />
          </View>
          <View style={styles.quickCell}>
            <QuickActionTile
              label="UE disponibles"
              icon="library-outline"
              onPress={() => navigation.navigate("StudentUesAvailable")}
            />
          </View>
          <View style={styles.quickCell}>
            <QuickActionTile
              label="Justificatifs"
              icon="document-text-outline"
              onPress={() => navigation.navigate("StudentJustifications")}
            />
          </View>
        </View>
      </Section>

      <Button label="Actualiser" variant="secondary" onPress={() => {
        void sessionsQuery.reload();
        void uesQuery.reload();
        void presencesQuery.reload();
      }} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  info: { fontFamily: theme.typography.body, color: theme.colors.muted, fontSize: 12 },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: theme.spacing.md,
    rowGap: theme.spacing.md
  },
  statCell: {
    width: "47.5%"
  },
  list: { gap: theme.spacing.sm },
  quickGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: theme.spacing.md,
    rowGap: theme.spacing.md
  },
  quickCell: {
    width: "47.5%"
  }
});
