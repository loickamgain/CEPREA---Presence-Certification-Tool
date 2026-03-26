import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Button } from "../../components/ui/Button";
import { useApiQuery } from "../../hooks/useApiQuery";
import { MonthlySessionsAgenda } from "../../components/calendar/MonthlySessionsAgenda";
import { professorGetSessions } from "../../services/professorService";
import type { ProfessorStackParamList } from "../../types/navigation";

export default function ProfessorSessionsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<ProfessorStackParamList>>();
  const sessionsQuery = useApiQuery(professorGetSessions, []);

  return (
    <MonthlySessionsAgenda
      title="Calendrier"
      description="Toutes vos sessions du mois, classées jour par jour."
      loading={sessionsQuery.loading}
      hasError={Boolean(sessionsQuery.error)}
      sessions={sessionsQuery.data}
      emptyStateTitle="Aucune session"
      emptyStateDescription="Aucune session planifiée."
      onReload={() => sessionsQuery.reload()}
      renderSessionActions={(session) => (
        <>
          <Button
            label="Code"
            variant="secondary"
            onPress={() => navigation.navigate("ProfessorSessionCode", { sessionId: session.id })}
          />
          <Button
            label="Présences"
            variant="secondary"
            onPress={() => navigation.navigate("ProfessorSessionPresences", { sessionId: session.id })}
          />
        </>
      )}
    />
  );
}
