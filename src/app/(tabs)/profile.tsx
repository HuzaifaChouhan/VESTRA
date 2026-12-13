import { useAuth } from "@/auth/AuthProvider";
import { RADIUS } from "@/constants/radius";
import { useOutfits } from "@/outfits/OutfitsProvider";
import { useProfile } from "@/profile/ProfileProvider";
import { useTabBarSpace } from "@/theme/layout";
import { useTheme } from "@/theme/ThemeProvider";
import { AVATAR_SIZE, useAvatarTransition } from "@/transitions/AvatarTransition";
import { useWardrobe } from "@/wardrobe/WardrobeProvider";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useRef, useState, type ComponentRef } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

const MODES = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
] as const;

function Stat({ value, label }: { value: string; label: string }) {
  const { colors } = useTheme();

  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, { color: colors.text }]}>{value}</Text>
      <Text style={{ color: colors.textMuted }}>{label}</Text>
    </View>
  );
}

type SettingsRowProps = {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  isLast?: boolean;
  onPress?: () => void;
};

function SettingsRow({ icon, label, isLast, onPress }: SettingsRowProps) {
  const { colors } = useTheme();

  return (
    <Pressable
      onPress={onPress ?? (() => Alert.alert(label, "Coming soon"))}
      style={[
        styles.row,
        !isLast && { borderBottomWidth: 1, borderBottomColor: colors.border },
      ]}
    >
      <Ionicons name={icon} size={20} color={colors.textMuted} />
      <Text style={[styles.rowLabel, { color: colors.text }]}>{label}</Text>
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

export default function ProfileScreen() {
  const { colors, isDark, mode, setMode } = useTheme();
  const { signOut, deleteAccount } = useAuth();
  const { profile } = useProfile();
  const { items } = useWardrobe();
  const { outfits } = useOutfits();
  const { setSource } = useAvatarTransition();
  const tabBarSpace = useTabBarSpace();

  const [isSigningOut, setIsSigningOut] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);

  const isDeleteConfirmed = deleteConfirmText.trim() === "DELETE";

  const favoritesCount = outfits.filter((outfit) => Boolean(outfit.isFavorite)).length;

  const avatarRef = useRef<ComponentRef<typeof View>>(null);

  const initial = (profile.name.trim()[0] ?? "?").toUpperCase();

  async function performSignOut() {
    if (isSigningOut) return;
    setIsSigningOut(true);
    try {
      const result = await signOut();
      if (result.error) {
        Alert.alert("Could not log out", result.error);
      }
    } finally {
      setIsSigningOut(false);
    }
  }

  function confirmLogOut() {
    if (Platform.OS === "web") {
      if (window.confirm("Log out of Vestra?")) {
        void performSignOut();
      }
      return;
    }

    Alert.alert("Log out", "Are you sure you want to log out?", [
      { text: "Cancel", style: "cancel" },
      { text: "Log out", style: "destructive", onPress: () => void performSignOut() },
    ]);
  }

  function openEditProfile() {
    const avatar = avatarRef.current;
    if (!avatar) {
      router.push("/edit-profile");
      return;
    }
    avatar.measureInWindow((x, y) => {
      setSource({ x, y });
      router.push("/edit-profile");
    });
  }

  function openDeleteDialog() {
    if (isSigningOut || isDeletingAccount) return;
    setDeleteConfirmText("");
    setDeleteError("");
    setDeleteDialogOpen(true);
  }

  function closeDeleteDialog() {
    if (isDeletingAccount) return;
    Keyboard.dismiss();
    setDeleteDialogOpen(false);
    setDeleteConfirmText("");
    setDeleteError("");
  }

  async function handleConfirmDeleteAccount() {
    if (isDeletingAccount || !isDeleteConfirmed) return;
    Keyboard.dismiss();
    setDeleteError("");
    setIsDeletingAccount(true);

    try {
      const result = await deleteAccount();
      if (result.error) {
        setDeleteError(result.error);
      }
    } catch {
      setDeleteError("Couldn't delete your account. Please try again.");
    } finally {
      setIsDeletingAccount(false);
    }
  }

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[styles.content, { paddingBottom: tabBarSpace }]}
    >
      <View style={styles.header}>
        <View
          ref={avatarRef}
          collapsable={false}
          style={[styles.avatar, { backgroundColor: colors.primary }]}
        >
          {profile.avatarUri ? (
            <Image
              source={{ uri: profile.avatarUri }}
              style={styles.avatarImage}
            />
          ) : (
            <Text style={[styles.avatarText, { color: colors.onPrimary }]}>
              {initial}
            </Text>
          )}
        </View>
        <Text style={[styles.name, { color: colors.text }]}>{profile.name}</Text>
        <Text style={{ color: colors.textMuted }}>{profile.email}</Text>
      </View>

      <View
        style={[
          styles.card,
          styles.statsRow,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Stat value={String(items.length)} label="Items" />
        <Stat value={String(outfits.length)} label="Outfits" />
        <Stat value={String(favoritesCount)} label="Favorites" />
      </View>

      <View style={styles.section}>
        <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>
          Appearance
        </Text>
        <View style={[styles.segmented, { backgroundColor: colors.surfaceAlt }]}>
          {MODES.map((m) => {
            const selected = mode === m.value;
            return (
              <Pressable
                key={m.value}
                onPress={() => setMode(m.value)}
                style={[
                  styles.segment,
                  selected && { backgroundColor: colors.primary },
                ]}
              >
                <Text style={{ color: selected ? colors.onPrimary : colors.text }}>
                  {m.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <SettingsRow
          icon="person-outline"
          label="Edit profile"
          onPress={openEditProfile}
        />
        <SettingsRow
          icon="notifications-outline"
          label="Notifications"
          onPress={() => router.push("/notifications")}
        />
        <SettingsRow
          icon="lock-closed-outline"
          label="Privacy"
          onPress={() => router.push("/privacy")}
        />
        <SettingsRow
          icon="help-circle-outline"
          label="Help and support"
          onPress={() => router.push("/help")}
          isLast
        />
      </View>

      <Pressable
        onPress={confirmLogOut}
        disabled={isSigningOut || isDeletingAccount}
        style={styles.logout}
      >
        <Text style={[styles.logoutText, { color: colors.danger }]}>
          {isSigningOut ? "Logging out..." : "Log out"}
        </Text>
      </Pressable>

      <View style={styles.dangerSection}>
        <Text style={[styles.sectionLabel, { color: colors.danger }]}>
          Danger zone
        </Text>
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: isDark
                ? "rgba(238, 112, 102, 0.4)"
                : "rgba(200, 69, 59, 0.35)",
            },
          ]}
        >
          <Pressable
            onPress={openDeleteDialog}
            disabled={isSigningOut || isDeletingAccount}
            accessibilityRole="button"
            accessibilityLabel="Delete account"
            style={({ pressed }) => [
              styles.row,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons name="trash-outline" size={20} color={colors.danger} />
            <Text style={[styles.dangerRowLabel, { color: colors.danger }]}>
              Delete account
            </Text>
            <Ionicons name="chevron-forward" size={18} color={colors.danger} />
          </Pressable>
        </View>
      </View>

      <Modal
        transparent
        visible={deleteDialogOpen}
        animationType="fade"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={closeDeleteDialog}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={closeDeleteDialog}
          />
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.modalHeader}>
              <Ionicons
                name="warning-outline"
                size={22}
                color={colors.danger}
              />
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                Delete account
              </Text>
            </View>

            <Text style={[styles.modalBody, { color: colors.textMuted }]}>
              This will permanently delete your account, wardrobe, outfits and
              photos. This cannot be undone.
            </Text>

            <View style={styles.confirmField}>
              <Text style={[styles.confirmLabel, { color: colors.text }]}>
                Type DELETE to confirm
              </Text>
              <TextInput
                value={deleteConfirmText}
                onChangeText={(text) => {
                  setDeleteConfirmText(text);
                  if (deleteError) setDeleteError("");
                }}
                editable={!isDeletingAccount}
                placeholder="DELETE"
                placeholderTextColor={colors.textMuted}
                autoCapitalize="characters"
                autoCorrect={false}
                returnKeyType="done"
                onSubmitEditing={() => void handleConfirmDeleteAccount()}
                style={[
                  styles.confirmInput,
                  {
                    color: colors.text,
                    backgroundColor: colors.background,
                    borderColor: deleteError ? colors.danger : colors.border,
                  },
                ]}
              />
            </View>

            {deleteError !== "" ? (
              <Text style={[styles.deleteErrorText, { color: colors.danger }]}>
                {deleteError}
              </Text>
            ) : null}

            <View style={styles.modalActions}>
              <Pressable
                onPress={closeDeleteDialog}
                disabled={isDeletingAccount}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.modalSecondaryBtn,
                  {
                    backgroundColor: colors.surfaceAlt,
                    borderColor: colors.border,
                  },
                  pressed && !isDeletingAccount && styles.pressed,
                ]}
              >
                <Text
                  style={[styles.modalSecondaryText, { color: colors.text }]}
                >
                  Cancel
                </Text>
              </Pressable>

              <Pressable
                onPress={() => void handleConfirmDeleteAccount()}
                disabled={!isDeleteConfirmed || isDeletingAccount}
                accessibilityRole="button"
                accessibilityState={{
                  disabled: !isDeleteConfirmed || isDeletingAccount,
                }}
                style={({ pressed }) => [
                  styles.modalDangerBtn,
                  {
                    backgroundColor: colors.danger,
                    opacity: !isDeleteConfirmed || isDeletingAccount ? 0.45 : 1,
                  },
                  pressed &&
                    isDeleteConfirmed &&
                    !isDeletingAccount &&
                    styles.pressed,
                ]}
              >
                {isDeletingAccount ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.modalDangerText}>Delete my account</Text>
                )}
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 20 },
  header: { alignItems: "center", gap: 6, paddingVertical: 12 },
  avatar: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: RADIUS.pill,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    marginBottom: 6,
  },
  avatarImage: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
  },
  avatarText: { fontSize: 32, fontWeight: "600" },
  name: { fontSize: 20, fontWeight: "600" },
  card: { borderWidth: 1, borderRadius: RADIUS.sharp },
  statsRow: { flexDirection: "row", paddingVertical: 16 },
  stat: { flex: 1, alignItems: "center", gap: 2 },
  statValue: { fontSize: 22, fontWeight: "600" },
  section: { gap: 8 },
  sectionLabel: { fontSize: 13 },
  segmented: { flexDirection: "row", borderRadius: RADIUS.pill, padding: 4 },
  segment: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 10,
    borderRadius: RADIUS.pill,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  rowLabel: { flex: 1, fontSize: 15 },
  logout: { alignItems: "center", paddingVertical: 12 },
  logoutText: { fontSize: 15, fontWeight: "500" },
  dangerSection: { gap: 8, marginTop: 8 },
  dangerRowLabel: { flex: 1, fontSize: 15, fontWeight: "600" },
  modalBackdrop: {
    flex: 1,
    justifyContent: "center",
    padding: 20,
    backgroundColor: "rgba(17, 13, 24, 0.54)",
  },
  modalCard: {
    borderWidth: 1,
    borderRadius: RADIUS.sharp,
    padding: 20,
    gap: 14,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "800",
  },
  modalBody: {
    fontSize: 14,
    lineHeight: 20,
  },
  confirmField: {
    gap: 6,
  },
  confirmLabel: {
    fontSize: 13,
    fontWeight: "600",
  },
  confirmInput: {
    height: 48,
    borderWidth: 1,
    borderRadius: RADIUS.sharp,
    paddingHorizontal: 14,
    fontSize: 15,
    fontWeight: "600",
  },
  deleteErrorText: {
    fontSize: 13,
    fontWeight: "600",
  },
  modalActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: 4,
  },
  modalSecondaryBtn: {
    borderWidth: 1,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 16,
    paddingVertical: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  modalSecondaryText: {
    fontSize: 14,
    fontWeight: "700",
  },
  modalDangerBtn: {
    borderRadius: RADIUS.pill,
    paddingHorizontal: 18,
    paddingVertical: 11,
    minWidth: 152,
    alignItems: "center",
    justifyContent: "center",
  },
  modalDangerText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  pressed: { opacity: 0.78 },
});