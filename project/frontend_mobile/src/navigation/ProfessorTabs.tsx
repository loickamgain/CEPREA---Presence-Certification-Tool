import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { Ionicons } from "@expo/vector-icons";
import { theme } from "../theme";
import ProfessorDashboardScreen from "../screens/dashboards/ProfessorDashboardScreen";
import ProfessorUesScreen from "../screens/professor/ProfessorUesScreen";
import ProfessorUeEnrollScreen from "../screens/professor/ProfessorUeEnrollScreen";
import ProfessorSessionsScreen from "../screens/professor/ProfessorSessionsScreen";
import ProfessorSessionCodeScreen from "../screens/professor/ProfessorSessionCodeScreen";
import ProfessorSessionPresencesScreen from "../screens/professor/ProfessorSessionPresencesScreen";
import ProfessorManualPresenceScreen from "../screens/professor/ProfessorManualPresenceScreen";
import ProfessorPresenceUpdateScreen from "../screens/professor/ProfessorPresenceUpdateScreen";
import ProfessorJustificationsScreen from "../screens/professor/ProfessorJustificationsScreen";
import ProfessorStatsByUeScreen from "../screens/professor/ProfessorStatsByUeScreen";
import InboxScreen from "../screens/common/InboxScreen";
import ProfileScreen from "../screens/common/ProfileScreen";
import type { ProfessorStackParamList, ProfessorTabParamList } from "../types/navigation";

const Stack = createNativeStackNavigator<ProfessorStackParamList>();
const CalendarStack = createNativeStackNavigator<ProfessorStackParamList>();
const Tab = createBottomTabNavigator<ProfessorTabParamList>();

function ProfessorStackNavigator() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: theme.colors.surface },
        headerTitleStyle: { fontFamily: theme.typography.display, fontSize: 16 },
        headerShadowVisible: false
      }}
    >
      <Stack.Screen name="ProfessorDashboard" component={ProfessorDashboardScreen} options={{ title: "Tableau de bord" }} />
      <Stack.Screen name="ProfessorUes" component={ProfessorUesScreen} options={{ title: "Mes UE" }} />
      <Stack.Screen name="ProfessorUeEnroll" component={ProfessorUeEnrollScreen} options={{ title: "UE disponibles" }} />
      <Stack.Screen name="ProfessorSessions" component={ProfessorSessionsScreen} options={{ title: "Calendrier" }} />
      <Stack.Screen name="ProfessorSessionCode" component={ProfessorSessionCodeScreen} options={{ title: "Code de session" }} />
      <Stack.Screen name="ProfessorSessionPresences" component={ProfessorSessionPresencesScreen} options={{ title: "Présences session" }} />
      <Stack.Screen name="ProfessorManualPresence" component={ProfessorManualPresenceScreen} options={{ title: "Présence manuelle" }} />
      <Stack.Screen name="ProfessorPresenceUpdate" component={ProfessorPresenceUpdateScreen} options={{ title: "Mise à jour présence" }} />
      <Stack.Screen name="ProfessorJustifications" component={ProfessorJustificationsScreen} options={{ title: "Justificatifs" }} />
      <Stack.Screen name="ProfessorStatsByUe" component={ProfessorStatsByUeScreen} options={{ title: "Statistiques UE" }} />
    </Stack.Navigator>
  );
}

function ProfessorCalendarStackNavigator() {
  return (
    <CalendarStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: theme.colors.surface },
        headerTitleStyle: { fontFamily: theme.typography.display, fontSize: 16 },
        headerShadowVisible: false
      }}
    >
      <CalendarStack.Screen name="ProfessorSessions" component={ProfessorSessionsScreen} options={{ title: "Calendrier" }} />
      <CalendarStack.Screen name="ProfessorSessionCode" component={ProfessorSessionCodeScreen} options={{ title: "Code de session" }} />
      <CalendarStack.Screen name="ProfessorSessionPresences" component={ProfessorSessionPresencesScreen} options={{ title: "Présences session" }} />
      <CalendarStack.Screen name="ProfessorManualPresence" component={ProfessorManualPresenceScreen} options={{ title: "Présence manuelle" }} />
      <CalendarStack.Screen name="ProfessorPresenceUpdate" component={ProfessorPresenceUpdateScreen} options={{ title: "Mise à jour présence" }} />
    </CalendarStack.Navigator>
  );
}

export function ProfessorTabs() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.muted,
        tabBarStyle: { borderTopColor: theme.colors.border, backgroundColor: theme.colors.surface }
      }}
    >
      <Tab.Screen
        name="ProfessorHome"
        component={ProfessorStackNavigator}
        options={{
          title: "Tableau",
          tabBarIcon: ({ color, size }) => <Ionicons name="grid-outline" color={color} size={size} />
        }}
      />
      <Tab.Screen
        name="ProfessorStats"
        component={ProfessorStatsByUeScreen}
        options={{
          title: "Stats UE",
          tabBarIcon: ({ color, size }) => <Ionicons name="analytics-outline" color={color} size={size} />
        }}
      />
      <Tab.Screen
        name="ProfessorCalendar"
        component={ProfessorCalendarStackNavigator}
        options={{
          title: "Calendrier",
          tabBarIcon: ({ color, size }) => <Ionicons name="calendar-outline" color={color} size={size} />
        }}
      />
      <Tab.Screen
        name="Inbox"
        component={InboxScreen}
        options={{
          title: "Inbox",
          tabBarIcon: ({ color, size }) => <Ionicons name="mail-outline" color={color} size={size} />
        }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{
          title: "Profil",
          tabBarIcon: ({ color, size }) => <Ionicons name="person-outline" color={color} size={size} />
        }}
      />
    </Tab.Navigator>
  );
}
