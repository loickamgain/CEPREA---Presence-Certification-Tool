import { useMemo, useState } from "react";
import { Modal, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import DateTimePicker, { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { theme } from "../../theme";

type FieldMode = "date" | "time" | "datetime";
type PickerMode = "date" | "time";

type DateTimeFieldProps = {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  mode?: FieldMode;
  placeholder?: string;
  helper?: string | null;
  error?: string | null;
};

function toTwoDigits(value: number) {
  return String(value).padStart(2, "0");
}

function parseValue(value: string, mode: FieldMode): Date | null {
  if (!value) return null;

  if (mode === "date") {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) return null;
    const [, year, month, day] = match;
    return new Date(Number(year), Number(month) - 1, Number(day), 0, 0, 0, 0);
  }

  if (mode === "time") {
    const match = /^(\d{2}):(\d{2})$/.exec(value);
    if (!match) return null;
    const [, hours, minutes] = match;
    const now = new Date();
    now.setHours(Number(hours), Number(minutes), 0, 0);
    return now;
  }

  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const [, year, month, day, hours, minutes] = match;
  return new Date(Number(year), Number(month) - 1, Number(day), Number(hours), Number(minutes), 0, 0);
}

function formatForApi(date: Date, mode: FieldMode) {
  const year = date.getFullYear();
  const month = toTwoDigits(date.getMonth() + 1);
  const day = toTwoDigits(date.getDate());
  const hours = toTwoDigits(date.getHours());
  const minutes = toTwoDigits(date.getMinutes());

  if (mode === "date") return `${year}-${month}-${day}`;
  if (mode === "time") return `${hours}:${minutes}`;
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

function formatForDisplay(date: Date, mode: FieldMode) {
  const hours = toTwoDigits(date.getHours());
  const minutes = toTwoDigits(date.getMinutes());

  if (mode === "time") return `${hours}:${minutes}`;

  const datePart = date.toLocaleDateString("fr-BE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  });

  if (mode === "date") return datePart;
  return `${datePart} ${hours}:${minutes}`;
}

export function DateTimeField({
  label,
  value,
  onChangeText,
  mode = "date",
  placeholder,
  helper,
  error
}: DateTimeFieldProps) {
  const parsedValue = useMemo(() => parseValue(value, mode), [mode, value]);
  const displayValue = parsedValue ? formatForDisplay(parsedValue, mode) : "";
  const iconName: keyof typeof Ionicons.glyphMap = mode === "time" ? "time-outline" : "calendar-outline";

  const [iosVisible, setIosVisible] = useState(false);
  const [iosPickerMode, setIosPickerMode] = useState<PickerMode>(mode === "time" ? "time" : "date");
  const [iosDraft, setIosDraft] = useState<Date>(parsedValue ?? new Date());

  const openAndroidPicker = () => {
    const initial = parsedValue ?? new Date();

    if (mode === "date") {
      DateTimePickerAndroid.open({
        mode: "date",
        value: initial,
        onChange: (_event, selectedDate) => {
          if (!selectedDate) return;
          onChangeText(formatForApi(selectedDate, "date"));
        }
      });
      return;
    }

    if (mode === "time") {
      DateTimePickerAndroid.open({
        mode: "time",
        value: initial,
        is24Hour: true,
        onChange: (_event, selectedTime) => {
          if (!selectedTime) return;
          onChangeText(formatForApi(selectedTime, "time"));
        }
      });
      return;
    }

    DateTimePickerAndroid.open({
      mode: "date",
      value: initial,
      onChange: (_event, selectedDate) => {
        if (!selectedDate) return;

        const dateStep = new Date(selectedDate);
        dateStep.setHours(initial.getHours(), initial.getMinutes(), 0, 0);

        DateTimePickerAndroid.open({
          mode: "time",
          value: dateStep,
          is24Hour: true,
          onChange: (_timeEvent, selectedTime) => {
            if (!selectedTime) return;
            const fullDate = new Date(dateStep);
            fullDate.setHours(selectedTime.getHours(), selectedTime.getMinutes(), 0, 0);
            onChangeText(formatForApi(fullDate, "datetime"));
          }
        });
      }
    });
  };

  const openIosPicker = () => {
    const initial = parsedValue ?? new Date();
    setIosDraft(initial);
    setIosPickerMode(mode === "time" ? "time" : "date");
    setIosVisible(true);
  };

  const openPicker = () => {
    if (Platform.OS === "android") {
      openAndroidPicker();
      return;
    }
    openIosPicker();
  };

  const handleIosPrimaryAction = () => {
    if (mode === "datetime" && iosPickerMode === "date") {
      setIosPickerMode("time");
      return;
    }

    onChangeText(formatForApi(iosDraft, mode));
    setIosVisible(false);
  };

  return (
    <View style={styles.wrapper}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.input, error ? styles.inputError : null]}>
        <Pressable style={styles.inputPressable} onPress={openPicker}>
          <Text style={[styles.value, !displayValue ? styles.placeholder : null]}>
            {displayValue || placeholder || "Sélectionner..."}
          </Text>
        </Pressable>

        {value ? (
          <Pressable style={styles.iconButton} onPress={() => onChangeText("")}>
            <Ionicons name="close-circle" size={18} color={theme.colors.muted} />
          </Pressable>
        ) : null}

        <Pressable style={styles.iconButton} onPress={openPicker}>
          <Ionicons name={iconName} size={18} color={theme.colors.info} />
        </Pressable>
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}
      {!error && helper ? <Text style={styles.helper}>{helper}</Text> : null}

      {Platform.OS === "ios" && iosVisible ? (
        <Modal transparent animationType="fade" visible={iosVisible} onRequestClose={() => setIosVisible(false)}>
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>{label}</Text>
              <DateTimePicker
                value={iosDraft}
                mode={iosPickerMode}
                display="spinner"
                is24Hour
                onChange={(_event, selected) => {
                  if (!selected) return;
                  setIosDraft(selected);
                }}
              />
              <View style={styles.modalActions}>
                <Pressable onPress={() => setIosVisible(false)} style={styles.modalButton}>
                  <Text style={styles.modalButtonText}>Annuler</Text>
                </Pressable>
                <Pressable onPress={handleIosPrimaryAction} style={[styles.modalButton, styles.modalButtonPrimary]}>
                  <Text style={[styles.modalButtonText, styles.modalButtonTextPrimary]}>
                    {mode === "datetime" && iosPickerMode === "date" ? "Suivant" : "Valider"}
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      ) : null}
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
    paddingHorizontal: 10,
    minHeight: 44,
    backgroundColor: theme.colors.surface,
    flexDirection: "row",
    alignItems: "center",
    gap: 4
  },
  inputError: {
    borderColor: theme.colors.danger
  },
  inputPressable: {
    flex: 1,
    minHeight: 40,
    justifyContent: "center"
  },
  value: {
    color: theme.colors.text,
    fontFamily: theme.typography.body,
    fontSize: 14
  },
  placeholder: {
    color: "#94a3b8"
  },
  iconButton: {
    paddingHorizontal: 2,
    paddingVertical: 2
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
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.35)",
    justifyContent: "center",
    padding: theme.spacing.lg
  },
  modalCard: {
    borderRadius: 16,
    padding: theme.spacing.md,
    backgroundColor: theme.colors.surface,
    gap: theme.spacing.sm
  },
  modalTitle: {
    fontFamily: theme.typography.bodySemiBold,
    fontSize: 14,
    color: theme.colors.text
  },
  modalActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10
  },
  modalButton: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingVertical: 8,
    paddingHorizontal: 14
  },
  modalButtonPrimary: {
    borderColor: theme.colors.primary,
    backgroundColor: "rgba(15, 118, 110, 0.12)"
  },
  modalButtonText: {
    fontFamily: theme.typography.bodySemiBold,
    fontSize: 13,
    color: theme.colors.text
  },
  modalButtonTextPrimary: {
    color: theme.colors.primary
  }
});
