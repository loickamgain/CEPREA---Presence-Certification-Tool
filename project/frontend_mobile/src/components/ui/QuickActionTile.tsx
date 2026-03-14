import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View, ViewStyle } from "react-native";
import { theme } from "../../theme";

type QuickActionTileProps = {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  style?: ViewStyle;
};

export function QuickActionTile({ label, icon, onPress, style }: QuickActionTileProps) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.tile, pressed ? styles.pressed : null, style]}>
      <View style={styles.iconWrap}>
        <Ionicons name={icon} size={18} color={theme.colors.info} />
      </View>
      <Text style={styles.label}>{label}</Text>
      <Ionicons name="chevron-forward" size={16} color={theme.colors.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderColor: "#99f6e4",
    backgroundColor: "#f0fdfa",
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 12,
    ...theme.shadow.sm
  },
  iconWrap: {
    width: 30,
    height: 30,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#ccfbf1"
  },
  label: {
    flex: 1,
    fontFamily: theme.typography.bodySemiBold,
    fontSize: 13,
    color: theme.colors.text
  },
  pressed: {
    transform: [{ scale: 0.98 }]
  }
});
