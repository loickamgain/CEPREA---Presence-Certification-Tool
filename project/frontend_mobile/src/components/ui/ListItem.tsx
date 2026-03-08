import * as React from "react";
import { Pressable, StyleSheet, Text, View, ViewStyle } from "react-native";
import { theme } from "../../theme";

type ListItemProps = {
  title: string;
  subtitle?: string;
  meta?: string;
  right?: React.ReactNode;
  onPress?: () => void;
  style?: ViewStyle;
};

export function ListItem({ title, subtitle, meta, right, onPress, style }: ListItemProps) {
  return (
    <Pressable onPress={onPress} style={[styles.container, style]}>
      <View style={styles.texts}>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        {meta ? <Text style={styles.meta}>{meta}</Text> : null}
      </View>
      {right ? <View style={styles.right}>{right}</View> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: theme.spacing.md,
    padding: theme.spacing.md,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    ...theme.shadow.sm
  },
  texts: { flex: 1, gap: 4 },
  title: {
    fontFamily: theme.typography.bodySemiBold,
    color: theme.colors.text,
    fontSize: 14
  },
  subtitle: {
    fontFamily: theme.typography.body,
    color: theme.colors.muted,
    fontSize: 12
  },
  meta: {
    fontFamily: theme.typography.body,
    color: "#94a3b8",
    fontSize: 11
  },
  right: { alignItems: "flex-end" }
});
