import { Ionicons } from "@expo/vector-icons";
import { useEffect, useRef, useState, type ComponentRef } from "react";
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableWithoutFeedback,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "@/auth/AuthProvider";
import { FadeInUp } from "@/components/FadeInUp";
import { RADIUS } from "@/constants/radius";
import { useTheme } from "@/theme/ThemeProvider";

const MIN_PASSWORD_LENGTH = 8;

type FieldKey = "password" | "confirm";

function formatResetError(raw: string): { text: string; expired: boolean } {
  const lower = raw.toLowerCase();
  if (
    lower.includes("expired") ||
    lower.includes("invalid token") ||
    lower.includes("invalid jwt") ||
    lower.includes("session_not_found") ||
    lower.includes("auth session missing")
  ) {
    return {
      text: "This link has expired. Request a new one.",
      expired: true,
    };
  }
  if (lower.includes("same_password") || lower.includes("should be different")) {
    return {
      text: "Choose a new password different from your current one.",
      expired: false,
    };
  }
  if (
    lower.includes("weak_password") ||
    lower.includes("weak password") ||
    lower.includes("password should be") ||
    lower.includes("at least")
  ) {
    return {
      text: "Password must be at least 8 characters.",
      expired: false,
    };
  }
  if (
    lower.includes("network") ||
    lower.includes("failed to fetch") ||
    lower.includes("timeout") ||
    lower.includes("connection")
  ) {
    return {
      text: "No connection. Check your internet and try again.",
      expired: false,
    };
  }
  return {
    text: "Could not update password. Please try again.",
    expired: false,
  };
}

export default function ResetPasswordScreen() {
  const { colors, isDark } = useTheme();
  const {
    recoveryState,
    updatePassword,
    finishPasswordRecovery,
    cancelPasswordRecovery,
  } = useAuth();
  const insets = useSafeAreaInsets();

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [focusedField, setFocusedField] = useState<FieldKey | null>(null);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<FieldKey, string>>
  >({});
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");
  const [linkExpired, setLinkExpired] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const confirmRef = useRef<ComponentRef<typeof TextInput>>(null);
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current !== null) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  const isExpired = recoveryState === "expired" || linkExpired;

  function clearFieldError(key: FieldKey) {
    setFormError("");
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  function inputBorderColor(key: FieldKey) {
    if (fieldErrors[key]) return colors.danger;
    if (focusedField === key) return colors.primary;
    return colors.border;
  }

  async function handleSubmit() {
    if (isSubmitting || notice !== "") return;
    Keyboard.dismiss();

    const nextErrors: Partial<Record<FieldKey, string>> = {};
    if (!newPassword) {
      nextErrors.password = "Enter a new password.";
    } else if (newPassword.length < MIN_PASSWORD_LENGTH) {
      nextErrors.password = "Password must be at least 8 characters.";
    }

    if (!confirmPassword) {
      nextErrors.confirm = "Confirm your new password.";
    } else if (newPassword !== confirmPassword) {
      nextErrors.confirm = "Passwords do not match.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setFormError("");
    setIsSubmitting(true);

    try {
      const result = await updatePassword(newPassword);
      if (result.error) {
        const formatted = formatResetError(result.error);
        if (formatted.expired) {
          setLinkExpired(true);
        } else {
          setFormError(formatted.text);
        }
        return;
      }

      setNotice("Password updated");
      redirectTimerRef.current = setTimeout(() => {
        redirectTimerRef.current = null;
        finishPasswordRecovery();
      }, 900);
    } catch (err) {
      const formatted = formatResetError(
        err instanceof Error ? err.message : ""
      );
      if (formatted.expired) {
        setLinkExpired(true);
      } else {
        setFormError(formatted.text);
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  if (recoveryState === "verifying") {
    return (
      <View
        style={[
          styles.centeredState,
          { backgroundColor: colors.background },
        ]}
      >
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.verifyingText, { color: colors.textMuted }]}>
          Verifying reset link...
        </Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={[styles.flex, { backgroundColor: colors.background }]}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
        <ScrollView
          contentContainerStyle={[
            styles.content,
            {
              paddingTop: Math.max(insets.top, 20) + 18,
              paddingBottom: Math.max(insets.bottom, 20) + 24,
            },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <FadeInUp style={styles.brandRow}>
            <Text style={[styles.brandMark, { color: colors.text }]}>
              VESTRA
            </Text>
            <View
              style={[styles.brandDot, { backgroundColor: colors.accent }]}
            />
          </FadeInUp>

          {isExpired ? (
            <FadeInUp delay={50} style={styles.expiredBlock}>
              <View
                style={[
                  styles.expiredIconCircle,
                  {
                    backgroundColor: isDark
                      ? "rgba(238, 112, 102, 0.14)"
                      : "rgba(200, 69, 59, 0.08)",
                    borderColor: colors.danger,
                  },
                ]}
              >
                <Ionicons
                  name="time-outline"
                  size={24}
                  color={colors.danger}
                />
              </View>

              <Text style={[styles.title, { color: colors.text }]}>
                Link expired
              </Text>
              <Text style={[styles.subtitle, { color: colors.textMuted }]}>
                This link has expired. Request a new one.
              </Text>

              <Pressable
                onPress={() => void cancelPasswordRecovery()}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.primaryButton,
                  { backgroundColor: colors.primary },
                  pressed && styles.pressed,
                ]}
              >
                <Text
                  style={[styles.primaryButtonText, { color: colors.onPrimary }]}
                >
                  Back to log in
                </Text>
              </Pressable>
            </FadeInUp>
          ) : (
            <>
              <FadeInUp delay={50} style={styles.headingBlock}>
                <Text style={[styles.title, { color: colors.text }]}>
                  Set a new password
                </Text>
                <Text style={[styles.subtitle, { color: colors.textMuted }]}>
                  Choose a password with at least 8 characters.
                </Text>
              </FadeInUp>

              <FadeInUp delay={90} style={styles.form}>
                <View style={styles.field}>
                  <Text style={[styles.label, { color: colors.textMuted }]}>
                    New password
                  </Text>
                  <View
                    style={[
                      styles.passwordWrap,
                      {
                        backgroundColor: colors.surface,
                        borderColor: inputBorderColor("password"),
                      },
                    ]}
                  >
                    <TextInput
                      value={newPassword}
                      onChangeText={(text) => {
                        setNewPassword(text);
                        clearFieldError("password");
                      }}
                      onFocus={() => setFocusedField("password")}
                      onBlur={() => setFocusedField(null)}
                      placeholder="At least 8 characters"
                      placeholderTextColor={colors.textMuted}
                      secureTextEntry={!showPasswords}
                      autoCapitalize="none"
                      autoCorrect={false}
                      textContentType="newPassword"
                      autoComplete="new-password"
                      returnKeyType="next"
                      onSubmitEditing={() => confirmRef.current?.focus()}
                      style={[styles.passwordInput, { color: colors.text }]}
                    />
                    <Pressable
                      onPress={() => setShowPasswords((prev) => !prev)}
                      hitSlop={10}
                      accessibilityRole="button"
                      accessibilityLabel={
                        showPasswords ? "Hide passwords" : "Show passwords"
                      }
                    >
                      <Ionicons
                        name={showPasswords ? "eye-off-outline" : "eye-outline"}
                        size={20}
                        color={colors.textMuted}
                      />
                    </Pressable>
                  </View>
                  {fieldErrors.password ? (
                    <Text style={[styles.fieldError, { color: colors.danger }]}>
                      {fieldErrors.password}
                    </Text>
                  ) : null}
                </View>

                <View style={styles.field}>
                  <Text style={[styles.label, { color: colors.textMuted }]}>
                    Confirm password
                  </Text>
                  <View
                    style={[
                      styles.passwordWrap,
                      {
                        backgroundColor: colors.surface,
                        borderColor: inputBorderColor("confirm"),
                      },
                    ]}
                  >
                    <TextInput
                      ref={confirmRef}
                      value={confirmPassword}
                      onChangeText={(text) => {
                        setConfirmPassword(text);
                        clearFieldError("confirm");
                      }}
                      onFocus={() => setFocusedField("confirm")}
                      onBlur={() => setFocusedField(null)}
                      placeholder="Re-enter your password"
                      placeholderTextColor={colors.textMuted}
                      secureTextEntry={!showPasswords}
                      autoCapitalize="none"
                      autoCorrect={false}
                      textContentType="newPassword"
                      autoComplete="new-password"
                      returnKeyType="done"
                      onSubmitEditing={() => void handleSubmit()}
                      style={[styles.passwordInput, { color: colors.text }]}
                    />
                    <Pressable
                      onPress={() => setShowPasswords((prev) => !prev)}
                      hitSlop={10}
                      accessibilityRole="button"
                      accessibilityLabel={
                        showPasswords ? "Hide passwords" : "Show passwords"
                      }
                    >
                      <Ionicons
                        name={showPasswords ? "eye-off-outline" : "eye-outline"}
                        size={20}
                        color={colors.textMuted}
                      />
                    </Pressable>
                  </View>
                  {fieldErrors.confirm ? (
                    <Text style={[styles.fieldError, { color: colors.danger }]}>
                      {fieldErrors.confirm}
                    </Text>
                  ) : null}
                </View>

                {formError !== "" ? (
                  <View
                    style={[
                      styles.errorBanner,
                      {
                        backgroundColor: isDark
                          ? "rgba(238, 112, 102, 0.14)"
                          : "rgba(200, 69, 59, 0.08)",
                        borderColor: colors.danger,
                      },
                    ]}
                  >
                    <Ionicons
                      name="alert-circle-outline"
                      size={16}
                      color={colors.danger}
                    />
                    <Text
                      style={[styles.errorBannerText, { color: colors.danger }]}
                    >
                      {formError}
                    </Text>
                  </View>
                ) : null}

                {notice !== "" ? (
                  <View
                    style={[
                      styles.noticeBox,
                      {
                        backgroundColor: colors.accentSoft,
                        borderColor: colors.accent,
                      },
                    ]}
                  >
                    <Text
                      style={[styles.noticeText, { color: colors.accentText }]}
                    >
                      {notice}
                    </Text>
                  </View>
                ) : null}

                <Pressable
                  onPress={() => void handleSubmit()}
                  disabled={isSubmitting || notice !== ""}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.primaryButton,
                    { backgroundColor: colors.primary },
                    (pressed || isSubmitting) && styles.pressed,
                  ]}
                >
                  {isSubmitting ? (
                    <ActivityIndicator color={colors.onPrimary} />
                  ) : (
                    <Text
                      style={[
                        styles.primaryButtonText,
                        { color: colors.onPrimary },
                      ]}
                    >
                      Update password
                    </Text>
                  )}
                </Pressable>
              </FadeInUp>

              <FadeInUp delay={140} style={styles.footer}>
                <Pressable
                  onPress={() => void cancelPasswordRecovery()}
                  hitSlop={10}
                  accessibilityRole="button"
                >
                  <Text style={[styles.footerLink, { color: colors.primary }]}>
                    Back to log in
                  </Text>
                </Pressable>
              </FadeInUp>
            </>
          )}
        </ScrollView>
      </TouchableWithoutFeedback>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  centeredState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    padding: 24,
  },
  verifyingText: {
    fontSize: 14,
    fontWeight: "600",
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 22,
    gap: 24,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  brandMark: {
    fontSize: 16,
    fontWeight: "900",
    letterSpacing: 2.6,
  },
  brandDot: {
    width: 7,
    height: 7,
    borderRadius: RADIUS.pill,
  },
  headingBlock: {
    gap: 6,
  },
  expiredBlock: {
    gap: 14,
    paddingTop: 12,
  },
  expiredIconCircle: {
    width: 48,
    height: 48,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 30,
    fontWeight: "700",
    letterSpacing: -0.4,
    fontFamily: Platform.select({ ios: "Georgia", android: "serif", default: "serif" }),
  },
  subtitle: {
    fontSize: 14.5,
    lineHeight: 20,
  },
  form: {
    gap: 16,
  },
  field: {
    gap: 7,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
  },
  passwordWrap: {
    height: 52,
    borderWidth: 1.5,
    borderRadius: RADIUS.sharp,
    paddingLeft: 16,
    paddingRight: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  passwordInput: {
    flex: 1,
    fontSize: 15.5,
    height: "100%",
  },
  fieldError: {
    fontSize: 12.5,
    fontWeight: "600",
  },
  errorBanner: {
    borderWidth: 1,
    borderRadius: RADIUS.sharp,
    paddingHorizontal: 14,
    paddingVertical: 11,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: "600",
    lineHeight: 18,
  },
  noticeBox: {
    borderWidth: 1,
    borderRadius: RADIUS.sharp,
    padding: 13,
  },
  noticeText: {
    fontSize: 13.5,
    fontWeight: "600",
    lineHeight: 19,
  },
  primaryButton: {
    height: 54,
    borderRadius: RADIUS.pill,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  primaryButtonText: {
    fontSize: 16,
    fontWeight: "700",
  },
  footer: {
    alignItems: "center",
    paddingTop: 4,
  },
  footerLink: {
    fontSize: 14,
    fontWeight: "700",
  },
  pressed: {
    opacity: 0.85,
  },
});
