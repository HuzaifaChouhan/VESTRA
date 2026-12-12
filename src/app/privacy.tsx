import { Ionicons } from "@expo/vector-icons";
import * as Linking from "expo-linking";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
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
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "@/auth/AuthProvider";
import { FadeInUp } from "@/components/FadeInUp";
import { PRIVACY_POLICY_URL, TERMS_URL } from "@/constants/legal";
import { RADIUS } from "@/constants/radius";
import { supabase } from "@/lib/supabase";
import { useTheme } from "@/theme/ThemeProvider";

const ITEM_PHOTOS_BUCKET = "item-photos";

const STORED_ITEMS = [
  "Your account email",
  "Your profile details",
  "Photos of your clothes",
  "Your wardrobe items and outfits",
] as const;

async function openExternalUrl(url: string, label: string) {
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert("Could not open link", `Unable to open ${label} right now.`);
  }
}

async function deleteAllUserPhotos(userId: string) {
  while (true) {
    const { data, error: listError } = await supabase.storage
      .from(ITEM_PHOTOS_BUCKET)
      .list(userId, { limit: 100 });

    if (listError) {
      throw new Error(listError.message);
    }

    const filePaths = (data ?? [])
      .filter((entry) => entry.name && entry.id !== null)
      .map((entry) => `${userId}/${entry.name}`);

    if (filePaths.length === 0) {
      break;
    }

    const { error: removeError } = await supabase.storage
      .from(ITEM_PHOTOS_BUCKET)
      .remove(filePaths);

    if (removeError) {
      throw new Error(removeError.message);
    }

    if ((data ?? []).length < 100) {
      break;
    }
  }
}

export default function PrivacyScreen() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const isConfirmReady = confirmText.trim() === "DELETE";

  function openDeleteModal() {
    setConfirmText("");
    setDeleteError("");
    setShowDeleteModal(true);
  }

  function closeDeleteModal() {
    if (isDeleting) return;
    setShowDeleteModal(false);
  }

  async function handleDeleteAccount() {
    if (!user || !isConfirmReady || isDeleting) return;

    setDeleteError("");
    setIsDeleting(true);

    try {
      // 1. Delete user's stored photos first while the auth token is still valid for storage RLS.
      await deleteAllUserPhotos(user.id);

      // 2. Delete auth.users row via security definer RPC (cascades to profiles, items, outfits, outfit_items).
      const { error: rpcError } = await supabase.rpc("delete_my_account");
      if (rpcError) {
        throw new Error(rpcError.message);
      }

      // 3. Clear the local session so the app returns straight to the login screen.
      await supabase.auth.signOut({ scope: "local" });
      setShowDeleteModal(false);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again.";
      setDeleteError(`Could not delete account: ${message}`);
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[
        styles.content,
        { paddingBottom: Math.max(insets.bottom, 24) + 16 },
      ]}
    >
      {/* What we store */}
      <FadeInUp style={styles.section}>
        <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>
          What we store
        </Text>
        <View
          style={[
            styles.card,
            styles.infoCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.bulletList}>
            {STORED_ITEMS.map((line) => (
              <View key={line} style={styles.bulletRow}>
                <View
                  style={[styles.bulletDot, { backgroundColor: colors.primary }]}
                />
                <Text style={[styles.bodyText, { color: colors.text }]}>
                  {line}
                </Text>
              </View>
            ))}
          </View>
          <Text style={[styles.mutedBody, { color: colors.textMuted }]}>
            Everything is private to your account and never shown to other users.
          </Text>
        </View>
      </FadeInUp>

      {/* How we use AI */}
      <FadeInUp delay={70} style={styles.section}>
        <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>
          How we use AI
        </Text>
        <View
          style={[
            styles.card,
            styles.infoCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.bodyText, { color: colors.text }]}>
            Photos are processed to remove backgrounds and suggest tags and
            outfits.
          </Text>
          <Text style={[styles.mutedBody, { color: colors.textMuted }]}>
            This only happens when those AI features are available.
          </Text>
        </View>
      </FadeInUp>

      {/* Legal links */}
      <FadeInUp delay={140} style={styles.section}>
        <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>
          Legal
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Pressable
            onPress={() => void openExternalUrl(PRIVACY_POLICY_URL, "Privacy policy")}
            accessibilityRole="link"
            style={[
              styles.row,
              { borderBottomWidth: 1, borderBottomColor: colors.border },
            ]}
          >
            <Ionicons
              name="document-text-outline"
              size={20}
              color={colors.textMuted}
            />
            <Text style={[styles.rowLabel, { color: colors.text }]}>
              Privacy policy
            </Text>
            <Ionicons name="open-outline" size={18} color={colors.textMuted} />
          </Pressable>

          <Pressable
            onPress={() => void openExternalUrl(TERMS_URL, "Terms of service")}
            accessibilityRole="link"
            style={styles.row}
          >
            <Ionicons name="reader-outline" size={20} color={colors.textMuted} />
            <Text style={[styles.rowLabel, { color: colors.text }]}>
              Terms of service
            </Text>
            <Ionicons name="open-outline" size={18} color={colors.textMuted} />
          </Pressable>
        </View>
      </FadeInUp>

      {/* Danger zone */}
      <FadeInUp delay={210} style={styles.dangerSection}>
        <Text style={[styles.sectionLabel, { color: colors.danger }]}>
          Danger zone
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.danger },
          ]}
        >
          <Pressable
            onPress={openDeleteModal}
            accessibilityRole="button"
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <Ionicons name="trash-outline" size={20} color={colors.danger} />
            <Text style={[styles.rowLabel, { color: colors.danger }]}>
              Delete account
            </Text>
            <Ionicons name="chevron-forward" size={18} color={colors.danger} />
          </Pressable>
        </View>
      </FadeInUp>

      {/* Delete confirmation modal */}
      <Modal
        visible={showDeleteModal}
        transparent
        animationType="fade"
        onRequestClose={closeDeleteModal}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.modalBackdrop}
        >
          <Pressable onPress={closeDeleteModal} style={StyleSheet.absoluteFill} />
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.modalHeader}>
              <Ionicons name="warning-outline" size={26} color={colors.danger} />
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                Delete your account?
              </Text>
            </View>

            <Text style={[styles.modalBody, { color: colors.textMuted }]}>
              This permanently removes your account, profile, items, outfits, and
              clothing photos. This cannot be undone.
            </Text>

            <View style={styles.confirmField}>
              <Text style={[styles.confirmLabel, { color: colors.text }]}>
                Type DELETE to confirm
              </Text>
              <TextInput
                value={confirmText}
                onChangeText={(text) => {
                  setConfirmText(text);
                  setDeleteError("");
                }}
                editable={!isDeleting}
                autoCapitalize="characters"
                autoCorrect={false}
                placeholder="DELETE"
                placeholderTextColor={colors.textMuted}
                style={[
                  styles.confirmInput,
                  {
                    color: colors.text,
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                  },
                ]}
              />
            </View>

            {deleteError !== "" && (
              <Text style={[styles.errorText, { color: colors.danger }]}>
                {deleteError}
              </Text>
            )}

            <View style={styles.modalActions}>
              <Pressable
                onPress={closeDeleteModal}
                disabled={isDeleting}
                style={[
                  styles.modalButton,
                  {
                    backgroundColor: colors.surfaceAlt,
                    borderColor: colors.border,
                    borderWidth: 1,
                  },
                ]}
              >
                <Text style={[styles.cancelText, { color: colors.text }]}>
                  Cancel
                </Text>
              </Pressable>

              <Pressable
                onPress={() => void handleDeleteAccount()}
                disabled={!isConfirmReady || isDeleting}
                style={[
                  styles.modalButton,
                  {
                    backgroundColor: colors.danger,
                    opacity: !isConfirmReady || isDeleting ? 0.45 : 1,
                  },
                ]}
              >
                {isDeleting ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.deleteButtonText}>Delete account</Text>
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
  section: { gap: 8 },
  dangerSection: { gap: 8, marginTop: 8 },
  sectionLabel: { fontSize: 13 },
  card: { borderWidth: 1, borderRadius: RADIUS.sharp, overflow: "hidden" },
  infoCard: { padding: 16, gap: 10 },
  bulletList: { gap: 8 },
  bulletRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  bulletDot: { width: 6, height: 6, borderRadius: RADIUS.pill },
  bodyText: { fontSize: 15, lineHeight: 21 },
  mutedBody: { fontSize: 13, lineHeight: 19 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  rowLabel: { flex: 1, fontSize: 15 },
  pressed: { opacity: 0.8 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.55)",
    justifyContent: "center",
    padding: 20,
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
    gap: 10,
  },
  modalTitle: { fontSize: 18, fontWeight: "700" },
  modalBody: { fontSize: 14, lineHeight: 20 },
  confirmField: { gap: 8, marginTop: 2 },
  confirmLabel: { fontSize: 13, fontWeight: "600" },
  confirmInput: {
    height: 46,
    borderWidth: 1,
    borderRadius: RADIUS.sharp,
    paddingHorizontal: 14,
    fontSize: 15,
    fontWeight: "600",
  },
  errorText: { fontSize: 13, lineHeight: 18 },
  modalActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
  },
  modalButton: {
    flex: 1,
    height: 46,
    borderRadius: RADIUS.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelText: { fontSize: 15, fontWeight: "600" },
  deleteButtonText: { color: "#FFFFFF", fontSize: 15, fontWeight: "700" },
});
