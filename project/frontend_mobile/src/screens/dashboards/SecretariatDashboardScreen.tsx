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
import { theme } from "../../theme";
import { useApiQuery } from "../../hooks/useApiQuery";
import { secretariatCountSessions, secretariatListUes } from "../../services/secretariatService";
import type { SecretariatStackParamList } from "../../types/navigation";

export default function SecretariatDashboardScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<SecretariatStackParamList>>();
  const uesQuery = useApiQuery(secretariatListUes, []);
  const sessionsCountQuery = useApiQuery(secretariatCountSessions, []);

  return (
    <Screen>
      <PageHeader
        kicker="CEPREA - Secrétariat"
        title="Tableau de bord"
        subtitle="Pilotage des UE, sessions et rapports de présence."
      />

      <Section title="Indicateurs" description="Vue synthétique des éléments clés.">
        {uesQuery.loading || sessionsCountQuery.loading ? (
          <Text style={styles.info}>Chargement...</Text>
        ) : null}
        {uesQuery.error || sessionsCountQuery.error ? (
          <InlineMessage variant="error" message="Erreur lors du chargement des données." />
        ) : null}
        <View style={styles.statsGrid}>
          <StatCard
            label="UE enregistrées"
            value={uesQuery.data?.length ?? 0}
            icon={<Ionicons name="book-outline" size={18} color={theme.colors.primary} />}
            meta="Mise à jour instantanée"
          />
          <StatCard
            label="Sessions"
            value={sessionsCountQuery.data ?? 0}
            icon={<Ionicons name="calendar-outline" size={18} color={theme.colors.primary} />}
            meta="Mise à jour instantanée"
          />
          <StatCard
            label="Présences"
            value={0}
            icon={<Ionicons name="people-outline" size={18} color={theme.colors.primary} />}
            meta="À brancher"
          />
          <StatCard
            label="Rapports"
            value={0}
            icon={<Ionicons name="document-text-outline" size={18} color={theme.colors.primary} />}
            meta="À brancher"
          />
        </View>
      </Section>

      <Section title="Accès rapide" description="Raccourcis vers les modules clés.">
        <View style={styles.quickGrid}>
          <Button label="UE" variant="secondary" onPress={() => navigation.navigate("SecretariatUes")} />
          <Button label="Sessions" variant="secondary" onPress={() => navigation.navigate("SecretariatSessions")} />
          <Button label="Rapports" variant="secondary" onPress={() => navigation.navigate("SecretariatReports")} />
          <Button label="Présences" variant="secondary" onPress={() => navigation.navigate("SecretariatPresences")} />
          <Button label="Affectation étudiants" variant="secondary" onPress={() => navigation.navigate("SecretariatStudentUes")} />
          <Button label="Affectation professeurs" variant="secondary" onPress={() => navigation.navigate("SecretariatTeacherUes")} />
        </View>
      </Section>

      <Button label="Actualiser" variant="secondary" onPress={() => {
        void uesQuery.reload();
        void sessionsCountQuery.reload();
      }} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  info: { fontFamily: theme.typography.body, color: theme.colors.muted, fontSize: 12 },
  statsGrid: { gap: theme.spacing.md },
  quickGrid: { gap: theme.spacing.sm }
});
