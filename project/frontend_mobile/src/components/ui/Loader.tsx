import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { theme } from "../../theme";

export function FullScreenLoader({ label = "Chargement..." }: { label?: string }) {
  return (
    <View style={styles.full}>
      <ActivityIndicator size="large" color={theme.colors.primary} />
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

export function InlineLoader({ label = "Chargement..." }: { label?: string }) {
  return (
    <View style={styles.inline}>
      <ActivityIndicator size="small" color={theme.colors.primary} />
      <Text style={styles.inlineLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  full: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: theme.colors.bg
  },
  label: {
    fontFamily: theme.typography.bodyMedium,
    color: theme.colors.muted
  },
  inline: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  inlineLabel: {
    fontFamily: theme.typography.body,
    fontSize: 12,
    color: theme.colors.muted
  }
});
