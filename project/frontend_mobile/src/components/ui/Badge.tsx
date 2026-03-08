import { StyleSheet, Text, View } from "react-native";
import { theme } from "../../theme";

type BadgeVariant = "neutral" | "success" | "warning" | "danger";

type BadgeProps = {
  label: string;
  variant?: BadgeVariant;
};

export function Badge({ label, variant = "neutral" }: BadgeProps) {
  return (
    <View style={[styles.base, styles[variant]]}>
      <Text style={[styles.text, styles[`text_${variant}`]]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1
  },
  text: {
    fontSize: 11,
    fontFamily: theme.typography.bodySemiBold
  },
  neutral: { backgroundColor: "#e2e8f0", borderColor: "#cbd5e1" },
  success: { backgroundColor: "#d1fae5", borderColor: "#a7f3d0" },
  warning: { backgroundColor: "#fef3c7", borderColor: "#fde68a" },
  danger: { backgroundColor: "#fee2e2", borderColor: "#fecaca" },
  text_neutral: { color: "#475569" },
  text_success: { color: "#065f46" },
  text_warning: { color: "#92400e" },
  text_danger: { color: "#991b1b" }
});
