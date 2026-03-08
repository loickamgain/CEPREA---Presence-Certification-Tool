import * as React from "react";
import { StyleSheet, Text, View, ViewStyle } from "react-native";
import { theme } from "../../theme";

type SectionProps = {
  title: string;
  description?: string;
  children: React.ReactNode;
  style?: ViewStyle;
};

export function Section({ title, description, children, style }: SectionProps) {
  return (
    <View style={[styles.section, style]}>
      <View style={styles.header}>
        <Text style={styles.title}>{title}</Text>
        {description ? <Text style={styles.description}>{description}</Text> : null}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: theme.spacing.md },
  header: { gap: 4 },
  title: {
    fontFamily: theme.typography.display,
    fontSize: 18,
    color: theme.colors.text
  },
  description: {
    fontFamily: theme.typography.body,
    fontSize: 13,
    color: theme.colors.muted
  }
});
