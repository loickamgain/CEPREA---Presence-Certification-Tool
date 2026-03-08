import { NavigationContainer, DefaultTheme } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useAuth } from "../context/AuthContext";
import { AuthNavigator } from "./AuthNavigator";
import { StudentTabs } from "./StudentTabs";
import { ProfessorTabs } from "./ProfessorTabs";
import { SecretariatTabs } from "./SecretariatTabs";
import { AdminTabs } from "./AdminTabs";
import type { RootStackParamList } from "../types/navigation";
import { FullScreenLoader } from "../components/ui/Loader";
import ForbiddenScreen from "../screens/common/ForbiddenScreen";
import { theme } from "../theme";

const Stack = createNativeStackNavigator<RootStackParamList>();

export function RootNavigator() {
  const { token, role, loading } = useAuth();

  if (loading) {
    return <FullScreenLoader />;
  }

  const navTheme = {
    ...DefaultTheme,
    dark: false,
    colors: {
      ...DefaultTheme.colors,
      primary: theme.colors.primary,
      background: theme.colors.bg,
      card: theme.colors.surface,
      text: theme.colors.text,
      border: theme.colors.border,
      notification: theme.colors.accent,
    },
  };

  return (
    <NavigationContainer theme={navTheme}>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!token ? (
          <Stack.Screen name="Auth" component={AuthNavigator} />
        ) : (
          <Stack.Screen
            name="App"
            component={
              role === "ETUDIANT"
                ? StudentTabs
                : role === "PROFESSEUR"
                ? ProfessorTabs
                : role === "SECRETARIAT"
                ? SecretariatTabs
                : role === "ADMIN"
                ? AdminTabs
                : ForbiddenScreen
            }
          />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}