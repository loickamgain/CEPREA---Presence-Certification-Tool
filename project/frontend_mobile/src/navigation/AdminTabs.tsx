import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { Ionicons } from "@expo/vector-icons";
import { theme } from "../theme";
import AdminDashboardScreen from "../screens/dashboards/AdminDashboardScreen";
import AdminUsersScreen from "../screens/admin/AdminUsersScreen";
import AdminUserDetailScreen from "../screens/admin/AdminUserDetailScreen";
import AdminUserEditScreen from "../screens/admin/AdminUserEditScreen";
import InboxScreen from "../screens/common/InboxScreen";
import ProfileScreen from "../screens/common/ProfileScreen";
import type { AdminStackParamList, AdminTabParamList } from "../types/navigation";

const Stack = createNativeStackNavigator<AdminStackParamList>();
const Tab = createBottomTabNavigator<AdminTabParamList>();

function AdminStackNavigator() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: theme.colors.surface },
        headerTitleStyle: { fontFamily: theme.typography.display, fontSize: 16 },
        headerShadowVisible: false
      }}
    >
      <Stack.Screen name="AdminDashboard" component={AdminDashboardScreen} options={{ title: "Tableau de bord" }} />
      <Stack.Screen name="AdminUsers" component={AdminUsersScreen} options={{ title: "Utilisateurs" }} />
      <Stack.Screen name="AdminUserDetail" component={AdminUserDetailScreen} options={{ title: "Fiche utilisateur" }} />
      <Stack.Screen name="AdminUserEdit" component={AdminUserEditScreen} options={{ title: "Édition utilisateur" }} />
    </Stack.Navigator>
  );
}

export function AdminTabs() {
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
        name="AdminHome"
        component={AdminStackNavigator}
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
