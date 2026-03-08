import { StyleSheet, Text, View } from "react-native";
import { theme } from "../../theme";

type MessageVariant = "info" | "error" | "success";

type InlineMessageProps = {
  message: string;
  variant?: MessageVariant;
};

export function InlineMessage({ message, variant = "info" }: InlineMessageProps) {
  return (
    <View style={[styles.base, styles[variant]]}>
      <Text style={[styles.text, styles[`text_${variant}`]]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    padding: 12,
    borderRadius: theme.radius.md,
    borderWidth: 1
  },
  info: { backgroundColor: "#eff6ff", borderColor: "#bfdbfe" },
  error: { backgroundColor: "#fee2e2", borderColor: "#fecaca" },
  success: { backgroundColor: "#dcfce7", borderColor: "#bbf7d0" },
  text: {
    fontSize: 12,
    fontFamily: theme.typography.bodyMedium
  },
  text_info: { color: "#1e3a8a" },
  text_error: { color: "#b91c1c" },
  text_success: { color: "#166534" }
});
