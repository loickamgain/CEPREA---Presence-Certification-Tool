import { ActivityIndicator, Pressable, StyleSheet, Text, View, ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { theme } from "../../theme";

type ButtonVariant = "primary" | "secondary" | "danger" | "ghost";

type ButtonProps = {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  full?: boolean;
  style?: ViewStyle;
};

export function Button({
  label,
  onPress,
  variant = "primary",
  disabled = false,
  loading = false,
  full = false,
  style
}: ButtonProps) {
  const isDisabled = disabled || loading;
  const isRefreshButton = label.trim().toLowerCase() === "actualiser";
  const showRefreshStyle = isRefreshButton && variant === "secondary";

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        showRefreshStyle ? styles.refresh : null,
        full ? styles.full : null,
        isDisabled ? styles.disabled : null,
        pressed && !isDisabled ? styles.pressed : null,
        style
      ]}
    >
      {loading ? (
        <ActivityIndicator color={variant === "secondary" || variant === "ghost" ? theme.colors.text : "#fff"} />
      ) : showRefreshStyle ? (
        <View style={styles.refreshContent}>
          <Ionicons name="refresh-outline" size={16} color={theme.colors.info} />
          <Text style={[styles.label, styles.label_secondary, styles.label_refresh]}>{label}</Text>
        </View>
      ) : (
        <Text style={[styles.label, styles[`label_${variant}`]]}>{label}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center"
  },
  primary: {
    backgroundColor: theme.colors.primary
  },
  secondary: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border
  },
  danger: {
    backgroundColor: theme.colors.danger
  },
  ghost: {
    backgroundColor: "transparent"
  },
  refresh: {
    backgroundColor: "#ecfeff",
    borderColor: "#67e8f9",
    ...theme.shadow.sm
  },
  refreshContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8
  },
  label: {
    fontFamily: theme.typography.bodySemiBold,
    fontSize: 14
  },
  label_primary: { color: "#fff" },
  label_secondary: { color: theme.colors.text },
  label_danger: { color: "#fff" },
  label_ghost: { color: theme.colors.text },
  label_refresh: { color: theme.colors.info },
  full: { alignSelf: "stretch" },
  disabled: { opacity: 0.6 },
  pressed: { transform: [{ scale: 0.98 }] }
});
