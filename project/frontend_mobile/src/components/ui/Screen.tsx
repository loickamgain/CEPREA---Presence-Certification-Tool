import * as React from "react";
import { LinearGradient } from "expo-linear-gradient";
import { ScrollView, StyleSheet, View, ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { theme } from "../../theme";

type ScreenProps = {
  children: React.ReactNode;
  scroll?: boolean;
  contentStyle?: ViewStyle;
  padding?: boolean;
};

export function Screen({ children, scroll = true, contentStyle, padding = true }: ScreenProps) {
  const content = (
    <View style={[styles.content, padding ? styles.padding : null, contentStyle]}>
      {children}
    </View>
  );

  return (
    <LinearGradient colors={[theme.colors.bg, theme.colors.surfaceSoft]} style={styles.root}>
      <SafeAreaView style={styles.safe}>
        {scroll ? (
          <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
            {content}
          </ScrollView>
        ) : (
          content
        )}
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1 },
  scroll: { paddingBottom: theme.spacing.xl },
  content: { flexGrow: 1, gap: theme.spacing.lg },
  padding: { paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.lg }
});