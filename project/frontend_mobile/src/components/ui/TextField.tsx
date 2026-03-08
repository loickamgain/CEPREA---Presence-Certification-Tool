import { StyleSheet, Text, TextInput, TextInputProps, View } from "react-native";
import { theme } from "../../theme";

type TextFieldProps = TextInputProps & {
  label: string;
  error?: string | null;
  helper?: string | null;
};

export function TextField({ label, error, helper, ...props }: TextFieldProps) {
  return (
    <View style={styles.wrapper}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        {...props}
        style={[styles.input, error ? styles.inputError : null]}
        placeholderTextColor="#94a3b8"
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {!error && helper ? <Text style={styles.helper}>{helper}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 6 },
  label: {
    fontFamily: theme.typography.bodySemiBold,
    fontSize: 13,
    color: "#334155"
  },
  input: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: theme.colors.surface,
    color: theme.colors.text,
    fontFamily: theme.typography.body,
    fontSize: 14
  },
  inputError: {
    borderColor: theme.colors.danger
  },
  error: {
    color: theme.colors.danger,
    fontSize: 12,
    fontFamily: theme.typography.bodyMedium
  },
  helper: {
    color: theme.colors.muted,
    fontSize: 12,
    fontFamily: theme.typography.bodyMedium
  }
});
