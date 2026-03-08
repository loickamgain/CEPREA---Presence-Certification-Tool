import { useCallback, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { RouteProp, useNavigation, useRoute } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Screen } from "../../components/ui/Screen";
import { Section } from "../../components/ui/Section";
import { InlineMessage } from "../../components/ui/InlineMessage";
import { Button } from "../../components/ui/Button";
import { Badge } from "../../components/ui/Badge";
import { theme } from "../../theme";
import { useApiQuery } from "../../hooks/useApiQuery";
import { adminActivateUser, adminGetUser, adminRefuseUser, adminSuspendUser } from "../../services/adminService";
import type { AdminStackParamList } from "../../types/navigation";
import { formatDateTime } from "../../utils/format";
import { assert } from "../../utils/assert";
import { getApiErrorMessage } from "../../utils/apiError";

export default function AdminUserDetailScreen() {
  const route = useRoute<RouteProp<AdminStackParamList, "AdminUserDetail">>();
  const navigation = useNavigation<NativeStackNavigationProp<AdminStackParamList>>();
  const { matricule } = route.params;

  assert(Boolean(matricule), "Matricule requis");

  const queryFn = useCallback(() => adminGetUser(matricule), [matricule]);
  const userQuery = useApiQuery(queryFn, [matricule]);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const runAction = async (action: "activate" | "suspend" | "refuse") => {
    try {
      setActionError(null);
      setActionLoading(action);
      if (action === "activate") await adminActivateUser(matricule);
      if (action === "suspend") await adminSuspendUser(matricule);
      if (action === "refuse") await adminRefuseUser(matricule);
      await userQuery.reload();
    } catch (err) {
      setActionError(getApiErrorMessage(err, "Impossible de mettre à jour l'utilisateur."));
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <Screen>
      <Section title="Fiche utilisateur" description={`Matricule: ${matricule}`}>
        {userQuery.loading ? <Text style={styles.info}>Chargement...</Text> : null}
        {userQuery.error ? <InlineMessage variant="error" message="Erreur lors du chargement." /> : null}
        {actionError ? <InlineMessage variant="error" message={actionError} /> : null}

        {userQuery.data ? (
          <View style={styles.card}>
            <Text style={styles.name}>{userQuery.data.prenom} {userQuery.data.nom}</Text>
            <Text style={styles.line}>Email: {userQuery.data.email}</Text>
            <Text style={styles.line}>Rôle: {userQuery.data.role}</Text>
            <View style={styles.row}>
              <Text style={styles.line}>Statut:</Text>
              <Badge label={userQuery.data.status} />
            </View>
            <Text style={styles.line}>Créé le: {formatDateTime(userQuery.data.created_at)}</Text>
          </View>
        ) : null}

        <View style={styles.actions}>
          <Button
            label="Éditer"
            variant="secondary"
            onPress={() => navigation.navigate("AdminUserEdit", { matricule })}
          />
          <Button
            label={actionLoading === "activate" ? "Activation..." : "Activer"}
            onPress={() => runAction("activate")}
            loading={actionLoading === "activate"}
          />
          <Button
            label={actionLoading === "suspend" ? "Suspension..." : "Suspendre"}
            onPress={() => runAction("suspend")}
            loading={actionLoading === "suspend"}
            variant="secondary"
          />
          <Button
            label={actionLoading === "refuse" ? "Refus..." : "Refuser"}
            onPress={() => runAction("refuse")}
            loading={actionLoading === "refuse"}
            variant="danger"
          />
        </View>
      </Section>

      <Button label="Actualiser" variant="secondary" onPress={() => userQuery.reload()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  info: { fontFamily: theme.typography.body, color: theme.colors.muted, fontSize: 12 },
  card: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.md,
    gap: 6,
    backgroundColor: theme.colors.surface
  },
  name: { fontFamily: theme.typography.displayBold, fontSize: 18, color: theme.colors.text },
  line: { fontFamily: theme.typography.body, fontSize: 12, color: theme.colors.muted },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  actions: { gap: theme.spacing.sm, marginTop: theme.spacing.md }
});
