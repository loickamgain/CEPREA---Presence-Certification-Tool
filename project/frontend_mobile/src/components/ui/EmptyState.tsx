import { StyleSheet, Text, View } from "react-native";
import { theme } from "../../theme";

type EmptyStateProps = {
  title: string;
  description: string;
};

export function EmptyState({ title, description }: EmptyStateProps) {
  return (
    <View style={styles.container}>
      <View style={styles.icon} />
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.description}>{description}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderStyle: "dashed",
    borderRadius: theme.radius.lg,
    padding: theme.spacing.lg,
    alignItems: "center",
    gap: 6,
    backgroundColor: theme.colors.surfaceSoft
  },
  icon: {
    width: 46,
    height: 46,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface
  },
  title: {
    fontFamily: theme.typography.bodySemiBold,
    fontSize: 14,
    color: theme.colors.text
  },
  description: {
    fontFamily: theme.typography.body,
    fontSize: 12,
    color: theme.colors.muted,
    textAlign: "center"
  }
});
