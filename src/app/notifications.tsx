import { Ionicons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useState } from "react";
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { FadeInUp } from "@/components/FadeInUp";
import { RADIUS } from "@/constants/radius";
import { usePersistedState } from "@/storage/usePersistedState";
import { useTheme } from "@/theme/ThemeProvider";

type TimeField = "dailyReminderTime" | "quietHoursStart" | "quietHoursEnd";

type NotificationPrefs = {
  allowNotifications: boolean;
  dailyReminder: boolean;
  dailyReminderTime: string;
  weatherSuggestions: boolean;
  wardrobeTips: boolean;
  productUpdates: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
};

const DEFAULT_PREFS: NotificationPrefs = {
  allowNotifications: true,
  dailyReminder: true,
  dailyReminderTime: "08:00",
  weatherSuggestions: false,
  wardrobeTips: false,
  productUpdates: false,
  quietHoursStart: "22:00",
  quietHoursEnd: "07:00",
};

function parseTimeString(time: string): Date {
  const [rawHours, rawMinutes] = time.split(":");
  const hours = Number(rawHours);
  const minutes = Number(rawMinutes);
  const date = new Date();
  date.setHours(
    Number.isFinite(hours) ? hours : 8,
    Number.isFinite(minutes) ? minutes : 0,
    0,
    0
  );
  return date;
}

function formatTimeString(date: Date): string {
  const h = String(date.getHours()).padStart(2, "0");
  const m = String(date.getMinutes()).padStart(2, "0");
  return `${h}:${m}`;
}

function formatDisplayTime(time: string): string {
  const date = parseTimeString(time);
  return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function shiftMinutes(time: string, deltaMinutes: number): string {
  const [rawH, rawM] = time.split(":");
  const total =
    ((Number(rawH) || 0) * 60 + (Number(rawM) || 0) + deltaMinutes + 1440) %
    1440;
  const h = String(Math.floor(total / 60)).padStart(2, "0");
  const m = String(total % 60).padStart(2, "0");
  return `${h}:${m}`;
}

const TIME_PICKER_TITLES: Record<TimeField, string> = {
  dailyReminderTime: "Daily outfit reminder",
  quietHoursStart: "Quiet hours start",
  quietHoursEnd: "Quiet hours end",
};

export default function NotificationsScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [prefs, setPrefs, loaded] = usePersistedState<NotificationPrefs>(
    "vestra.notifications",
    DEFAULT_PREFS
  );
  const [activePicker, setActivePicker] = useState<TimeField | null>(null);

  if (!loaded) return null;

  const masterOn = prefs.allowNotifications;

  function updatePref<K extends keyof NotificationPrefs>(
    key: K,
    value: NotificationPrefs[K]
  ) {
    setPrefs((current) => ({ ...current, [key]: value }));
  }

  function renderSwitchRow({
    icon,
    label,
    subtitle,
    value,
    onValueChange,
    disabled,
    isLast,
  }: {
    icon: keyof typeof Ionicons.glyphMap;
    label: string;
    subtitle?: string;
    value: boolean;
    onValueChange: (next: boolean) => void;
    disabled?: boolean;
    isLast?: boolean;
  }) {
    return (
      <View
        style={[
          styles.row,
          !isLast && { borderBottomWidth: 1, borderBottomColor: colors.border },
          disabled && styles.dimmed,
        ]}
      >
        <Ionicons name={icon} size={20} color={colors.textMuted} />
        <View style={styles.rowText}>
          <Text style={[styles.rowLabel, { color: colors.text }]}>{label}</Text>
          {subtitle ? (
            <Text style={[styles.rowSub, { color: colors.textMuted }]}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        <Switch
          value={value}
          onValueChange={onValueChange}
          disabled={disabled}
          trackColor={{ false: colors.border, true: colors.primary }}
          thumbColor={colors.surface}
        />
      </View>
    );
  }

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[
        styles.content,
        { paddingBottom: Math.max(insets.bottom, 24) + 16 },
      ]}
    >
      {/* Master toggle */}
      <FadeInUp>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          {renderSwitchRow({
            icon: "notifications-outline",
            label: "Allow notifications",
            value: masterOn,
            onValueChange: (next) => updatePref("allowNotifications", next),
            isLast: true,
          })}
        </View>
      </FadeInUp>

      {/* Individual toggles */}
      <FadeInUp delay={70} style={styles.section}>
        <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>
          Reminders
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          {renderSwitchRow({
            icon: "sunny-outline",
            label: "Daily outfit reminder",
            value: prefs.dailyReminder,
            onValueChange: (next) => updatePref("dailyReminder", next),
            disabled: !masterOn,
          })}

          <Pressable
            onPress={() => setActivePicker("dailyReminderTime")}
            disabled={!masterOn}
            accessibilityRole="button"
            style={[
              styles.row,
              { borderBottomWidth: 1, borderBottomColor: colors.border },
              (!masterOn || !prefs.dailyReminder) && styles.dimmed,
            ]}
          >
            <Ionicons name="time-outline" size={20} color={colors.textMuted} />
            <Text style={[styles.rowLabel, styles.rowFlex, { color: colors.text }]}>
              Reminder time
            </Text>
            <Text style={[styles.rowValue, { color: colors.primary }]}>
              {formatDisplayTime(prefs.dailyReminderTime)}
            </Text>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>

          {renderSwitchRow({
            icon: "partly-sunny-outline",
            label: "Weather suggestions",
            subtitle: "Coming soon",
            value: prefs.weatherSuggestions,
            onValueChange: (next) => updatePref("weatherSuggestions", next),
            disabled: !masterOn,
          })}

          {renderSwitchRow({
            icon: "sparkles-outline",
            label: "Wardrobe tips",
            subtitle: "Coming soon",
            value: prefs.wardrobeTips,
            onValueChange: (next) => updatePref("wardrobeTips", next),
            disabled: !masterOn,
          })}

          {renderSwitchRow({
            icon: "megaphone-outline",
            label: "Product updates",
            value: prefs.productUpdates,
            onValueChange: (next) => updatePref("productUpdates", next),
            disabled: !masterOn,
            isLast: true,
          })}
        </View>
      </FadeInUp>

      {/* Quiet hours */}
      <FadeInUp delay={140} style={styles.section}>
        <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>
          Quiet hours
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={[styles.row, !masterOn && styles.dimmed]}>
            <Ionicons name="moon-outline" size={20} color={colors.textMuted} />
            <Text style={[styles.rowLabel, styles.rowFlex, { color: colors.text }]}>
              Quiet hours
            </Text>
            <View style={styles.quietChips}>
              <Pressable
                onPress={() => setActivePicker("quietHoursStart")}
                disabled={!masterOn}
                accessibilityRole="button"
                accessibilityLabel="Quiet hours start time"
                style={[
                  styles.timeChip,
                  {
                    backgroundColor: colors.surfaceAlt,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text style={[styles.timeChipText, { color: colors.text }]}>
                  {formatDisplayTime(prefs.quietHoursStart)}
                </Text>
              </Pressable>
              <Text style={{ color: colors.textMuted }}>to</Text>
              <Pressable
                onPress={() => setActivePicker("quietHoursEnd")}
                disabled={!masterOn}
                accessibilityRole="button"
                accessibilityLabel="Quiet hours end time"
                style={[
                  styles.timeChip,
                  {
                    backgroundColor: colors.surfaceAlt,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text style={[styles.timeChipText, { color: colors.text }]}>
                  {formatDisplayTime(prefs.quietHoursEnd)}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </FadeInUp>

      <FadeInUp delay={200}>
        <Text style={[styles.note, { color: colors.textMuted }]}>
          Reminders will start working in a future update.
        </Text>
      </FadeInUp>

      {/* Native Android dialog */}
      {Platform.OS === "android" && activePicker && (
        <DateTimePicker
          value={parseTimeString(prefs[activePicker])}
          mode="time"
          display="default"
          onValueChange={(_event, selectedDate) => {
            updatePref(activePicker, formatTimeString(selectedDate));
            setActivePicker(null);
          }}
          onDismiss={() => setActivePicker(null)}
        />
      )}

      {/* iOS & Web clean modal picker */}
      {Platform.OS !== "android" && activePicker && (
        <Modal
          visible
          transparent
          animationType="fade"
          onRequestClose={() => setActivePicker(null)}
        >
          <Pressable
            onPress={() => setActivePicker(null)}
            style={styles.modalBackdrop}
          >
            <Pressable
              onPress={() => {}}
              style={[
                styles.modalCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                {TIME_PICKER_TITLES[activePicker]}
              </Text>

              {Platform.OS === "ios" ? (
                <DateTimePicker
                  value={parseTimeString(prefs[activePicker])}
                  mode="time"
                  display="spinner"
                  onValueChange={(_event, selectedDate) => {
                    updatePref(activePicker, formatTimeString(selectedDate));
                  }}
                />
              ) : (
                <View style={styles.webTimeControls}>
                  <Pressable
                    onPress={() =>
                      updatePref(
                        activePicker,
                        shiftMinutes(prefs[activePicker], -15)
                      )
                    }
                    style={[
                      styles.stepButton,
                      {
                        backgroundColor: colors.surfaceAlt,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <Ionicons name="remove" size={20} color={colors.text} />
                  </Pressable>
                  <Text style={[styles.webTimeText, { color: colors.text }]}>
                    {formatDisplayTime(prefs[activePicker])}
                  </Text>
                  <Pressable
                    onPress={() =>
                      updatePref(
                        activePicker,
                        shiftMinutes(prefs[activePicker], 15)
                      )
                    }
                    style={[
                      styles.stepButton,
                      {
                        backgroundColor: colors.surfaceAlt,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <Ionicons name="add" size={20} color={colors.text} />
                  </Pressable>
                </View>
              )}

              <Pressable
                onPress={() => setActivePicker(null)}
                style={[styles.doneButton, { backgroundColor: colors.primary }]}
              >
                <Text style={[styles.doneButtonText, { color: colors.onPrimary }]}>
                  Done
                </Text>
              </Pressable>
            </Pressable>
          </Pressable>
        </Modal>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 20 },
  section: { gap: 8 },
  sectionLabel: { fontSize: 13 },
  card: { borderWidth: 1, borderRadius: RADIUS.sharp, overflow: "hidden" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  rowText: { flex: 1, gap: 2 },
  rowFlex: { flex: 1 },
  rowLabel: { fontSize: 15 },
  rowSub: { fontSize: 12 },
  rowValue: { fontSize: 14, fontWeight: "600" },
  dimmed: { opacity: 0.45 },
  quietChips: { flexDirection: "row", alignItems: "center", gap: 6 },
  timeChip: {
    borderWidth: 1,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  timeChipText: { fontSize: 13, fontWeight: "600" },
  note: { fontSize: 13, textAlign: "center", paddingHorizontal: 8 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.45)",
    justifyContent: "center",
    padding: 24,
  },
  modalCard: {
    borderWidth: 1,
    borderRadius: RADIUS.sharp,
    padding: 20,
    gap: 16,
  },
  modalTitle: { fontSize: 17, fontWeight: "700", textAlign: "center" },
  webTimeControls: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    paddingVertical: 8,
  },
  stepButton: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  webTimeText: { fontSize: 22, fontWeight: "700", minWidth: 104, textAlign: "center" },
  doneButton: {
    height: 46,
    borderRadius: RADIUS.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  doneButtonText: { fontSize: 15, fontWeight: "700" },
});
