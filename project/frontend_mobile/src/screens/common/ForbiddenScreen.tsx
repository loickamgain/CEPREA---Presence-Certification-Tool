import { StyleSheet, Text, View } from "react-native";
import { Screen } from "../../components/ui/Screen";
import { Button } from "../../components/ui/Button";
import { theme } from "../../theme";
import { useAuth } from "../../context/AuthContext";

export default function ForbiddenScreen() {
  const { signOut } = useAuth();

  return (
    <Screen>
      <View style={styles.container}>
        <Text style={styles.title}>Accès refusé</Text>
        <Text style={styles.subtitle}>
          Votre rôle n'est pas autorisé à accéder à cet écran.
        </Text>
        <Button label="Se reconnecter" onPress={() => { void signOut(); }} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: theme.spacing.md,
    alignItems: "center",
    justifyContent: "center",
    flex: 1
  },
  title: {
    fontSize: 22,
    fontFamily: theme.typography.displayBold,
    color: theme.colors.text
  },
  subtitle: {
    fontSize: 13,
    fontFamily: theme.typography.body,
    color: theme.colors.muted,
    textAlign: "center"
  }
});
