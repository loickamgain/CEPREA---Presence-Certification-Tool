import * as React from "react";
import { StyleSheet, Text, View, ViewStyle } from "react-native";
import { theme } from "../../theme";

type PageHeaderProps = {
  kicker?: string;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  style?: ViewStyle;
};

export function PageHeader({ kicker, title, subtitle, action, style }: PageHeaderProps) {
  return (
    <View style={[styles.root, style]}>
      <View style={styles.texts}>
        {kicker ? <Text style={styles.kicker}>{kicker}</Text> : null}
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {action ? <View style={styles.action}>{action}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: theme.spacing.md
  },
  texts: { flex: 1, gap: 4 },
  kicker: {
    textTransform: "uppercase",
    letterSpacing: 1.1,
    fontSize: 11,
    color: "#94a3b8",
    fontFamily: theme.typography.bodySemiBold
  },
  title: {
    fontSize: 24,
    color: theme.colors.text,
    fontFamily: theme.typography.displayBold
  },
  subtitle: {
    fontSize: 13,
    color: theme.colors.muted,
    fontFamily: theme.typography.body
  },
  action: { alignSelf: "center" }
});
