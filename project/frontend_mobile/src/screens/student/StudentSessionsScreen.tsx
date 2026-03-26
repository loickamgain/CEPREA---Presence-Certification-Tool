import { useApiQuery } from "../../hooks/useApiQuery";
import { MonthlySessionsAgenda } from "../../components/calendar/MonthlySessionsAgenda";
import { studentGetSessions } from "../../services/studentService";

export default function StudentSessionsScreen() {
  const sessionsQuery = useApiQuery(studentGetSessions, []);

  return (
    <MonthlySessionsAgenda
      title="Calendrier"
      description="Toutes vos sessions du mois, classées jour par jour."
      loading={sessionsQuery.loading}
      hasError={Boolean(sessionsQuery.error)}
      sessions={sessionsQuery.data}
      emptyStateTitle="Aucune session"
      emptyStateDescription="Vous n'avez pas encore de sessions planifiées."
      onReload={() => sessionsQuery.reload()}
    />
  );
}
