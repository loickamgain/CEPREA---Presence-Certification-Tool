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
import { professorGetSessions, professorGetUes } from "../../services/professorService";
import type { ProfessorStackParamList } from "../../types/navigation";
import { formatDate, formatTimeRange } from "../../utils/format";

export default function ProfessorDashboardScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<ProfessorStackParamList>>();

  const sessionsQuery = useApiQuery(professorGetSessions, []);
  const uesQuery = useApiQuery(professorGetUes, []);

  const nextSessions = useMemo(() => {
    const data = sessionsQuery.data ?? [];
    return [...data]
      .sort((a, b) => new Date(a.jour).getTime() - new Date(b.jour).getTime())
      .slice(0, 3);
  }, [sessionsQuery.data]);

  return (
    <Screen>
      <PageHeader
        kicker="CEPREA - Professeur"
        title="Tableau de bord"
        subtitle="Vue synthétique des UE et des sessions à venir."
      />

      <Section title="Indicateurs" description="UE enseignées et sessions planifiées.">
        {sessionsQuery.loading || uesQuery.loading ? (
          <Text style={styles.info}>Chargement...</Text>
        ) : null}
        {sessionsQuery.error || uesQuery.error ? (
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
              label="Présences à valider"
              value={0}
              icon={<Ionicons name="checkbox-outline" size={18} color={theme.colors.primary} />}
              meta="À brancher"
            />
          </View>
        </View>
      </Section>

      <Section title="Prochaines sessions" description="Sessions à venir pour vos UE.">
        {sessionsQuery.loading ? <Text style={styles.info}>Chargement...</Text> : null}
        {sessionsQuery.error ? <InlineMessage variant="error" message="Erreur lors du chargement." /> : null}
        {nextSessions.length === 0 ? (
          <EmptyState title="Aucune session" description="Aucune session à venir pour l'instant." />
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

      <Section title="Accès rapide" description="Actions clés pour vos cours et présences.">
        <View style={styles.quickGrid}>
          <View style={styles.quickCell}>
            <QuickActionTile label="Mes UE" icon="book-outline" onPress={() => navigation.navigate("ProfessorUes")} />
          </View>
          <View style={styles.quickCell}>
            <QuickActionTile
              label="Mes sessions"
              icon="calendar-outline"
              onPress={() => navigation.navigate("ProfessorSessions")}
            />
          </View>
          <View style={styles.quickCell}>
            <QuickActionTile
              label="Justificatifs"
              icon="document-text-outline"
              onPress={() => navigation.navigate("ProfessorJustifications")}
            />
          </View>
        </View>
      </Section>

      <Button label="Actualiser" variant="secondary" onPress={() => {
        void sessionsQuery.reload();
        void uesQuery.reload();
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
