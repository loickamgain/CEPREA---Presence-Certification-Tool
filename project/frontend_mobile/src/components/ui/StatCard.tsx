import * as React from "react";
import { StyleSheet, Text, View } from "react-native";
import { theme } from "../../theme";

type StatCardProps = {
  label: string;
  value: string | number;
  meta?: string;
  icon?: React.ReactNode;
};

export function StatCard({ label, value, meta, icon }: StatCardProps) {
  return (
    <View style={styles.card}>
      <View style={styles.icon}>{icon}</View>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
      {meta ? <Text style={styles.meta}>{meta}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.md,
    gap: 6,
    ...theme.shadow.sm
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.surface
  },
  label: {
    fontSize: 12,
    color: "#64748b",
    fontFamily: theme.typography.bodyMedium
  },
  value: {
    fontSize: 22,
    color: theme.colors.text,
    fontFamily: theme.typography.displayBold
  },
  meta: {
    fontSize: 11,
    color: "#94a3b8",
    fontFamily: theme.typography.body
  }
});
