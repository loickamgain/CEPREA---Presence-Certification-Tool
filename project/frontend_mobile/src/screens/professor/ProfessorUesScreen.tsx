import { StyleSheet, Text, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Screen } from "../../components/ui/Screen";
import { Section } from "../../components/ui/Section";
import { InlineMessage } from "../../components/ui/InlineMessage";
import { EmptyState } from "../../components/ui/EmptyState";
import { ListItem } from "../../components/ui/ListItem";
import { Button } from "../../components/ui/Button";
import { theme } from "../../theme";
import { useApiQuery } from "../../hooks/useApiQuery";
import { professorGetUes } from "../../services/professorService";
import type { ProfessorStackParamList } from "../../types/navigation";

export default function ProfessorUesScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<ProfessorStackParamList>>();
  const uesQuery = useApiQuery(professorGetUes, []);

  return (
    <Screen>
      <Section title="Mes UE" description="Unités d'enseignement dont vous êtes référent.">
        {uesQuery.loading ? <Text style={styles.info}>Chargement...</Text> : null}
        {uesQuery.error ? <InlineMessage variant="error" message="Erreur lors du chargement des UE." /> : null}
        {uesQuery.data && uesQuery.data.length === 0 ? (
          <EmptyState title="Aucune UE" description="Vous n'êtes associé à aucune UE." />
        ) : (
          <View style={styles.list}>
            {uesQuery.data?.map((ue) => (
              <ListItem
                key={ue.code}
                title={`${ue.code} • ${ue.nom}`}
                subtitle={`Bloc ${ue.bloc ?? "-"} • ${ue.credits ?? 0} crédits`}
              />
            ))}
          </View>
        )}
      </Section>

      <Button label="UE disponibles" variant="secondary" onPress={() => navigation.navigate("ProfessorUeEnroll")} />
      <Button label="Actualiser" variant="secondary" onPress={() => uesQuery.reload()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  info: { fontFamily: theme.typography.body, color: theme.colors.muted, fontSize: 12 },
  list: { gap: theme.spacing.sm }
});
