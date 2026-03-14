import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Screen } from "../../components/ui/Screen";
import { PageHeader } from "../../components/ui/PageHeader";
import { Section } from "../../components/ui/Section";
import { StatCard } from "../../components/ui/StatCard";
import { InlineMessage } from "../../components/ui/InlineMessage";
import { Button } from "../../components/ui/Button";
import { QuickActionTile } from "../../components/ui/QuickActionTile";
import { theme } from "../../theme";
import { useApiQuery } from "../../hooks/useApiQuery";
import { adminGetOverview } from "../../services/adminService";
import type { AdminStackParamList } from "../../types/navigation";
import { useAuth } from "../../context/AuthContext";
import { formatNumber } from "../../utils/format";

export default function AdminDashboardScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<AdminStackParamList>>();
  const { user } = useAuth();
  const displayName = [user?.prenom, user?.nom].filter(Boolean).join(" ") || "Administrateur";

  const overviewQuery = useApiQuery(adminGetOverview, []);

  const stats = [
    {
      label: "Utilisateurs",
      value: formatNumber(overviewQuery.data?.total_users),
      icon: "people-outline" as const,
      meta: "Total comptes"
    },
    {
      label: "Étudiants actifs",
      value: formatNumber(overviewQuery.data?.users_by_role?.ETUDIANT),
      icon: "school-outline" as const,
      meta: overviewQuery.data?.users_by_status?.ACTIVE
        ? `Actifs (tous rôles): ${formatNumber(overviewQuery.data.users_by_status.ACTIVE)}`
        : "Statuts indisponibles"
    },
    {
      label: "Professeurs",
      value: formatNumber(overviewQuery.data?.users_by_role?.PROFESSEUR),
      icon: "person-outline" as const,
      meta: "Enseignants référents"
    },
    {
      label: "Rapports générés",
      value: formatNumber(overviewQuery.data?.total_reports),
      icon: "document-text-outline" as const,
      meta: "Exports et synthèses"
    },
    {
      label: "Sessions actives",
      value: formatNumber(overviewQuery.data?.total_sessions),
      icon: "pulse-outline" as const,
      meta: "Sessions planifiées"
    }
  ];

  return (
    <Screen>
      <PageHeader
        kicker="CEPREA - Administration"
        title="Tableau de bord"
        subtitle={`Bienvenue, ${displayName}. Voici les indicateurs clés de la plateforme.`}
      />

      <Section title="Indicateurs clés" description="Suivi global des utilisateurs, sessions et rapports.">
        {overviewQuery.loading ? <Text style={styles.info}>Chargement...</Text> : null}
        {overviewQuery.error ? <InlineMessage variant="error" message="Erreur lors du chargement." /> : null}
        <View style={styles.statsGrid}>
          {stats.map((stat) => (
            <View key={stat.label} style={styles.statCell}>
              <StatCard
                label={stat.label}
                value={stat.value}
                meta={stat.meta}
                icon={<Ionicons name={stat.icon} size={18} color={theme.colors.primary} />}
              />
            </View>
          ))}
        </View>
      </Section>

      <Section title="Accès rapide" description="Navigation directe vers les principaux outils admin.">
        <View style={styles.quickGrid}>
          <View style={styles.quickCellFull}>
            <QuickActionTile
              label="Gestion utilisateurs"
              icon="people-outline"
              onPress={() => navigation.navigate("AdminUsers")}
            />
          </View>
        </View>
      </Section>

      <Button label="Actualiser" variant="secondary" onPress={() => overviewQuery.reload()} />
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
  quickGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: theme.spacing.md,
    rowGap: theme.spacing.md
  },
  quickCellFull: {
    width: "100%",
  }
});
