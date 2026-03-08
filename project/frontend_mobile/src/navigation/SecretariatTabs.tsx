import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { Ionicons } from "@expo/vector-icons";
import { theme } from "../theme";
import SecretariatDashboardScreen from "../screens/dashboards/SecretariatDashboardScreen";
import SecretariatUesScreen from "../screens/secretariat/SecretariatUesScreen";
import SecretariatUeDetailScreen from "../screens/secretariat/SecretariatUeDetailScreen";
import SecretariatStudentUesScreen from "../screens/secretariat/SecretariatStudentUesScreen";
import SecretariatTeacherUesScreen from "../screens/secretariat/SecretariatTeacherUesScreen";
import SecretariatSessionsScreen from "../screens/secretariat/SecretariatSessionsScreen";
import SecretariatPresencesScreen from "../screens/secretariat/SecretariatPresencesScreen";
import SecretariatReportsScreen from "../screens/secretariat/SecretariatReportsScreen";
import InboxScreen from "../screens/common/InboxScreen";
import ProfileScreen from "../screens/common/ProfileScreen";
import type { SecretariatStackParamList, SecretariatTabParamList } from "../types/navigation";

const Stack = createNativeStackNavigator<SecretariatStackParamList>();
const Tab = createBottomTabNavigator<SecretariatTabParamList>();

function SecretariatStackNavigator() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: theme.colors.surface },
        headerTitleStyle: { fontFamily: theme.typography.display, fontSize: 16 },
        headerShadowVisible: false
      }}
    >
      <Stack.Screen name="SecretariatDashboard" component={SecretariatDashboardScreen} options={{ title: "Tableau de bord" }} />
      <Stack.Screen name="SecretariatUes" component={SecretariatUesScreen} options={{ title: "UE" }} />
      <Stack.Screen name="SecretariatUeDetail" component={SecretariatUeDetailScreen} options={{ title: "Détail UE" }} />
      <Stack.Screen name="SecretariatStudentUes" component={SecretariatStudentUesScreen} options={{ title: "Affectation étudiants" }} />
      <Stack.Screen name="SecretariatTeacherUes" component={SecretariatTeacherUesScreen} options={{ title: "Affectation professeurs" }} />
      <Stack.Screen name="SecretariatSessions" component={SecretariatSessionsScreen} options={{ title: "Sessions" }} />
      <Stack.Screen name="SecretariatPresences" component={SecretariatPresencesScreen} options={{ title: "Présences" }} />
      <Stack.Screen name="SecretariatReports" component={SecretariatReportsScreen} options={{ title: "Rapports" }} />
    </Stack.Navigator>
  );
}

export function SecretariatTabs() {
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
        name="SecretariatHome"
        component={SecretariatStackNavigator}
        options={{
          title: "Tableau",
          tabBarIcon: ({ color, size }) => <Ionicons name="grid-outline" color={color} size={size} />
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
