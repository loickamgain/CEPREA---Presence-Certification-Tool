import { useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Screen } from "../../components/ui/Screen";
import { Section } from "../../components/ui/Section";
import { InlineMessage } from "../../components/ui/InlineMessage";
import { EmptyState } from "../../components/ui/EmptyState";
import { ListItem } from "../../components/ui/ListItem";
import { Button } from "../../components/ui/Button";
import { theme } from "../../theme";
import { useApiQuery } from "../../hooks/useApiQuery";
import { professorEnrollUe, professorGetAllUes, professorGetUes, professorUnenrollUe } from "../../services/professorService";
import { getApiErrorMessage } from "../../utils/apiError";

export default function ProfessorUeEnrollScreen() {
  const allUesQuery = useApiQuery(professorGetAllUes, []);
  const myUesQuery = useApiQuery(professorGetUes, []);
  const [actionCode, setActionCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const myUeSet = useMemo(() => new Set(myUesQuery.data?.map((ue) => ue.code) ?? []), [myUesQuery.data]);

  const handleToggle = async (code: string) => {
    try {
      setError(null);
      setActionCode(code);
      if (myUeSet.has(code)) {
        await professorUnenrollUe(code);
      } else {
        await professorEnrollUe(code);
      }
      await myUesQuery.reload();
      await allUesQuery.reload();
    } catch (err) {
      setError(getApiErrorMessage(err, "Impossible de mettre à jour cette UE."));
    } finally {
      setActionCode(null);
    }
  };

  return (
    <Screen>
      <Section title="UE disponibles" description="Ajouter ou retirer des UE référentes.">
        {allUesQuery.loading || myUesQuery.loading ? <Text style={styles.info}>Chargement...</Text> : null}
        {allUesQuery.error || myUesQuery.error ? (
          <InlineMessage variant="error" message="Erreur lors du chargement des UE." />
        ) : null}
        {error ? <InlineMessage variant="error" message={error} /> : null}
        {allUesQuery.data && allUesQuery.data.length === 0 ? (
          <EmptyState title="Aucune UE" description="Aucune UE disponible pour l'instant." />
        ) : (
          <View style={styles.list}>
            {allUesQuery.data?.map((ue) => {
              const selected = myUeSet.has(ue.code);
              return (
                <ListItem
                  key={ue.code}
                  title={`${ue.code} • ${ue.nom}`}
                  subtitle={`Bloc ${ue.bloc ?? "-"} • ${ue.credits ?? 0} crédits`}
                  right={
                    <Button
                      label={actionCode === ue.code ? "Mise à jour..." : selected ? "Retirer" : "Ajouter"}
                      onPress={() => handleToggle(ue.code)}
                      loading={actionCode === ue.code}
                      variant={selected ? "secondary" : "primary"}
                    />
                  }
                />
              );
            })}
          </View>
        )}
      </Section>

      <Button label="Actualiser" variant="secondary" onPress={() => {
        void allUesQuery.reload();
        void myUesQuery.reload();
      }} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  info: { fontFamily: theme.typography.body, color: theme.colors.muted, fontSize: 12 },
  list: { gap: theme.spacing.sm }
});
