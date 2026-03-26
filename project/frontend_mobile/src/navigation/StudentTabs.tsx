import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { Ionicons } from "@expo/vector-icons";
import { theme } from "../theme";
import StudentDashboardScreen from "../screens/dashboards/StudentDashboardScreen";
import StudentSessionsScreen from "../screens/student/StudentSessionsScreen";
import StudentUesAvailableScreen from "../screens/student/StudentUesAvailableScreen";
import StudentUesMyScreen from "../screens/student/StudentUesMyScreen";
import StudentPresencesScreen from "../screens/student/StudentPresencesScreen";
import StudentJustificationsScreen from "../screens/student/StudentJustificationsScreen";
import StudentScanScreen from "../screens/student/StudentScanScreen";
import StudentStatsByUeScreen from "../screens/student/StudentStatsByUeScreen";
import InboxScreen from "../screens/common/InboxScreen";
import ProfileScreen from "../screens/common/ProfileScreen";
import type { StudentStackParamList, StudentTabParamList } from "../types/navigation";

const Stack = createNativeStackNavigator<StudentStackParamList>();
const CalendarStack = createNativeStackNavigator<StudentStackParamList>();
const Tab = createBottomTabNavigator<StudentTabParamList>();

function StudentStackNavigator() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: theme.colors.surface },
        headerTitleStyle: { fontFamily: theme.typography.display, fontSize: 16 },
        headerShadowVisible: false
      }}
    >
      <Stack.Screen name="StudentDashboard" component={StudentDashboardScreen} options={{ title: "Tableau de bord" }} />
      <Stack.Screen name="StudentSessions" component={StudentSessionsScreen} options={{ title: "Calendrier" }} />
      <Stack.Screen name="StudentUesAvailable" component={StudentUesAvailableScreen} options={{ title: "UE disponibles" }} />
      <Stack.Screen name="StudentUesMy" component={StudentUesMyScreen} options={{ title: "Mes UE" }} />
      <Stack.Screen name="StudentPresences" component={StudentPresencesScreen} options={{ title: "Mes présences" }} />
      <Stack.Screen name="StudentJustifications" component={StudentJustificationsScreen} options={{ title: "Justificatifs" }} />
      <Stack.Screen name="StudentStatsByUe" component={StudentStatsByUeScreen} options={{ title: "Statistiques UE" }} />
    </Stack.Navigator>
  );
}

function StudentCalendarStackNavigator() {
  return (
    <CalendarStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: theme.colors.surface },
        headerTitleStyle: { fontFamily: theme.typography.display, fontSize: 16 },
        headerShadowVisible: false
      }}
    >
      <CalendarStack.Screen name="StudentSessions" component={StudentSessionsScreen} options={{ title: "Calendrier" }} />
    </CalendarStack.Navigator>
  );
}

export function StudentTabs() {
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
        name="StudentHome"
        component={StudentStackNavigator}
        options={{
          title: "Tableau",
          tabBarIcon: ({ color, size }) => <Ionicons name="grid-outline" color={color} size={size} />
        }}
      />
      <Tab.Screen
        name="StudentStats"
        component={StudentStatsByUeScreen}
        options={{
          title: "Stats UE",
          tabBarIcon: ({ color, size }) => <Ionicons name="analytics-outline" color={color} size={size} />
        }}
      />
      <Tab.Screen
        name="StudentScan"
        component={StudentScanScreen}
        options={{
          title: "Scanner",
          tabBarIcon: ({ color, size }) => <Ionicons name="qr-code-outline" color={color} size={size} />
        }}
      />
      <Tab.Screen
        name="StudentCalendar"
        component={StudentCalendarStackNavigator}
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
