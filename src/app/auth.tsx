import { Ionicons } from "@expo/vector-icons";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useRef, useState, type ComponentRef } from "react";
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableWithoutFeedback,
  View,
  type LayoutChangeEvent,
} from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "@/auth/AuthProvider";
import { FadeInUp } from "@/components/FadeInUp";
import { RADIUS } from "@/constants/radius";
import { useTheme } from "@/theme/ThemeProvider";

WebBrowser.maybeCompleteAuthSession();

type AuthMode = "login" | "signup";
type FieldKey = "name" | "email" | "password";

const ENABLE_SOCIAL_LOGIN = true;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TOGGLE_DURATION_MS = 260;
const RESET_SENT_MESSAGE =
  "If an account exists for this email, a reset link has been sent.";

function formatPasswordResetError(raw: string): string | null {
  const lower = raw.toLowerCase();
  if (
    lower.includes("rate limit") ||
    lower.includes("too many") ||
    lower.includes("429") ||
    lower.includes("only request this after")
  ) {
    return "Too many reset attempts. Please wait a moment and try again.";
  }
  if (
    lower.includes("network") ||
    lower.includes("failed to fetch") ||
    lower.includes("timeout") ||
    lower.includes("unable to resolve") ||
    lower.includes("connection")
  ) {
    return "No connection. Check your internet and try again.";
  }
  // Never reveal whether an account exists for the given email.
  if (
    lower.includes("not found") ||
    lower.includes("no user") ||
    lower.includes("does not exist")
  ) {
    return null;
  }
  return "Could not send reset link right now. Please try again.";
}

function formatAuthError(raw: string): string {
  const lower = raw.toLowerCase();
  if (
    lower.includes("invalid login credentials") ||
    lower.includes("invalid_credentials")
  ) {
    return "Incorrect email or password. Check your details and try again.";
  }
  if (
    lower.includes("already registered") ||
    lower.includes("already exists") ||
    lower.includes("user already")
  ) {
    return "An account with this email already exists. Try logging in instead.";
  }
  if (
    lower.includes("weak_password") ||
    lower.includes("weak password") ||
    lower.includes("at least 6") ||
    lower.includes("password should be")
  ) {
    return "Weak password. Choose at least 6 characters.";
  }
  if (
    lower.includes("network") ||
    lower.includes("failed to fetch") ||
    lower.includes("timeout") ||
    lower.includes("unable to resolve") ||
    lower.includes("connection")
  ) {
    return "No connection. Check your internet and try again.";
  }
  if (lower.includes("email not confirmed")) {
    return "Please confirm your email address from the link we sent before logging in.";
  }
  if (
    lower.includes("provider is not enabled") ||
    lower.includes("unsupported provider")
  ) {
    return "This sign-in provider is not enabled yet in Supabase.";
  }
  return raw;
}

export default function AuthScreen() {
  const { colors, isDark } = useTheme();
  const {
    signIn,
    signUp,
    signInWithGoogle,
    sendPasswordResetEmail,
    authNotice,
    clearAuthNotice,
  } = useAuth();
  const insets = useSafeAreaInsets();

  const [mode, setMode] = useState<AuthMode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [focusedField, setFocusedField] = useState<FieldKey | null>(null);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<FieldKey, string>>
  >({});
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetError, setResetError] = useState("");
  const [resetSent, setResetSent] = useState(false);
  const [isSendingReset, setIsSendingReset] = useState(false);

  const isBusy = isSubmitting || isGoogleLoading;

  const nameRef = useRef<ComponentRef<typeof TextInput>>(null);
  const emailRef = useRef<ComponentRef<typeof TextInput>>(null);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);

  const toggleTrackWidth = useSharedValue(0);
  const modeProgress = useSharedValue(0);

  useEffect(() => {
    if (!authNotice) return;
    setNotice(authNotice);
    clearAuthNotice();
  }, [authNotice, clearAuthNotice]);

  useEffect(() => {
    modeProgress.value = withTiming(mode === "login" ? 0 : 1, {
      duration: TOGGLE_DURATION_MS,
      easing: Easing.out(Easing.cubic),
    });
  }, [mode, modeProgress]);

  function switchMode(nextMode: AuthMode) {
    if (nextMode === mode || isBusy) return;
    setMode(nextMode);
    setFieldErrors({});
    setFormError("");
    setNotice("");
  }

  function clearFieldError(key: FieldKey) {
    setFormError("");
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  function handleToggleLayout(event: LayoutChangeEvent) {
    const w = event.nativeEvent.layout.width;
    if (w > 0) {
      toggleTrackWidth.value = w;
    }
  }

  const sliderStyle = useAnimatedStyle(() => {
    const innerWidth = Math.max(0, toggleTrackWidth.value - 8);
    const pillWidth = innerWidth / 2;
    return {
      width: pillWidth,
      transform: [{ translateX: modeProgress.value * pillWidth }],
    };
  });

  async function handleSubmit() {
    if (isBusy) return;
    Keyboard.dismiss();

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const nextErrors: Partial<Record<FieldKey, string>> = {};

    if (mode === "signup" && !trimmedName) {
      nextErrors.name = "Enter your name.";
    }
    if (!trimmedEmail) {
      nextErrors.email = "Enter your email address.";
    } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
      nextErrors.email = "Enter a valid email address.";
    }
    if (!password) {
      nextErrors.password = "Enter your password.";
    } else if (mode === "signup" && password.length < 6) {
      nextErrors.password = "Password must be at least 6 characters.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setFormError("");
    setNotice("");
    setIsSubmitting(true);

    try {
      if (mode === "login") {
        const result = await signIn(trimmedEmail, password);
        if (result.error) {
          setFormError(formatAuthError(result.error));
        }
      } else {
        const result = await signUp(trimmedEmail, password, trimmedName);
        if (result.error) {
          setFormError(formatAuthError(result.error));
        } else if (result.needsEmailConfirmation) {
          setNotice(
            "Account created! Check your email to confirm your address, then log in."
          );
        }
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Something went wrong. Try again.";
      setFormError(formatAuthError(msg));
    } finally {
      setIsSubmitting(false);
    }
  }

  const isLogin = mode === "login";

  async function handleGoogleLogin() {
    if (isBusy) return;
    Keyboard.dismiss();
    setFieldErrors({});
    setFormError("");
    setNotice("");
    setIsGoogleLoading(true);

    try {
      const result = await signInWithGoogle();
      if (result.error) {
        const friendly = formatAuthError(result.error);
        setFormError(friendly);
        Alert.alert("Google sign-in", friendly);
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Could not complete Google sign in.";
      const friendly = formatAuthError(msg);
      setFormError(friendly);
      Alert.alert("Google sign-in", friendly);
    } finally {
      setIsGoogleLoading(false);
    }
  }

  function openForgotPasswordModal() {
    if (isBusy) return;
    Keyboard.dismiss();
    setResetEmail(email.trim());
    setResetError("");
    setResetSent(false);
    setForgotOpen(true);
  }

  async function handleSendResetLink() {
    if (isSendingReset) return;
    const trimmed = resetEmail.trim();
    if (!trimmed) {
      setResetError("Enter your email address.");
      return;
    }
    if (!EMAIL_PATTERN.test(trimmed)) {
      setResetError("Enter a valid email address.");
      return;
    }

    setResetError("");
    setIsSendingReset(true);

    try {
      const result = await sendPasswordResetEmail(trimmed);
      if (result.error) {
        const friendly = formatPasswordResetError(result.error);
        if (friendly) {
          setResetError(friendly);
          return;
        }
      }
      setResetSent(true);
      setNotice(RESET_SENT_MESSAGE);
      setFormError("");
    } catch (err) {
      const friendly = formatPasswordResetError(
        err instanceof Error ? err.message : ""
      );
      if (friendly) {
        setResetError(friendly);
      } else {
        setResetSent(true);
        setNotice(RESET_SENT_MESSAGE);
      }
    } finally {
      setIsSendingReset(false);
    }
  }

  function inputBorderColor(key: FieldKey) {
    if (fieldErrors[key]) return colors.danger;
    if (focusedField === key) return colors.primary;
    return colors.border;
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
          {/* Top compact brand mark & segmented mode toggle */}
          <FadeInUp style={styles.topBlock}>
            <View style={styles.brandRow}>
              <Text style={[styles.brandMark, { color: colors.text }]}>
                VESTRA
              </Text>
              <View
                style={[styles.brandDot, { backgroundColor: colors.accent }]}
              />
            </View>

            <View
              onLayout={handleToggleLayout}
              style={[
                styles.segmentedWrap,
                {
                  backgroundColor: colors.surfaceAlt,
                  borderColor: colors.border,
                },
              ]}
            >
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.segmentedSlider,
                  {
                    backgroundColor: colors.surface,
                    borderColor: isDark
                      ? "rgba(255, 255, 255, 0.08)"
                      : colors.border,
                  },
                  sliderStyle,
                ]}
              />

              <Pressable
                onPress={() => switchMode("login")}
                accessibilityRole="tab"
                accessibilityState={{ selected: isLogin }}
                style={styles.segmentBtn}
              >
                <Text
                  style={[
                    styles.segmentText,
                    { color: isLogin ? colors.primary : colors.textMuted },
                  ]}
                >
                  Log in
                </Text>
              </Pressable>

              <Pressable
                onPress={() => switchMode("signup")}
                accessibilityRole="tab"
                accessibilityState={{ selected: !isLogin }}
                style={styles.segmentBtn}
              >
                <Text
                  style={[
                    styles.segmentText,
                    { color: !isLogin ? colors.primary : colors.textMuted },
                  ]}
                >
                  Sign up
                </Text>
              </Pressable>
            </View>
          </FadeInUp>

          {/* Headline & one-line subtitle */}
          <FadeInUp delay={50} style={styles.headingBlock}>
            <Text style={[styles.title, { color: colors.text }]}>
              {isLogin ? "Welcome back" : "Create your account"}
            </Text>
            <Text style={[styles.subtitle, { color: colors.textMuted }]}>
              {isLogin
                ? "Enter your email and password to open your wardrobe."
                : "Set up your account to start styling with Vestra."}
            </Text>
          </FadeInUp>

          {/* Labeled Inputs */}
          <FadeInUp delay={90} style={styles.form}>
            {!isLogin ? (
              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.textMuted }]}>
                  Name
                </Text>
                <TextInput
                  ref={nameRef}
                  value={name}
                  onChangeText={(text) => {
                    setName(text);
                    clearFieldError("name");
                  }}
                  onFocus={() => setFocusedField("name")}
                  onBlur={() => setFocusedField(null)}
                  placeholder="Your name"
                  placeholderTextColor={colors.textMuted}
                  autoCapitalize="words"
                  textContentType="name"
                  autoComplete="name"
                  returnKeyType="next"
                  onSubmitEditing={() => emailRef.current?.focus()}
                  style={[
                    styles.input,
                    {
                      color: colors.text,
                      backgroundColor: colors.surface,
                      borderColor: inputBorderColor("name"),
                    },
                  ]}
                />
                {fieldErrors.name ? (
                  <Text style={[styles.fieldError, { color: colors.danger }]}>
                    {fieldErrors.name}
                  </Text>
                ) : null}
              </View>
            ) : null}

            <View style={styles.field}>
              <Text style={[styles.label, { color: colors.textMuted }]}>
                Email address
              </Text>
              <TextInput
                ref={emailRef}
                value={email}
                onChangeText={(text) => {
                  setEmail(text);
                  clearFieldError("email");
                }}
                onFocus={() => setFocusedField("email")}
                onBlur={() => setFocusedField(null)}
                placeholder="you@example.com"
                placeholderTextColor={colors.textMuted}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                textContentType="emailAddress"
                autoComplete="email"
                returnKeyType="next"
                onSubmitEditing={() => passwordRef.current?.focus()}
                style={[
                  styles.input,
                  {
                    color: colors.text,
                    backgroundColor: colors.surface,
                    borderColor: inputBorderColor("email"),
                  },
                ]}
              />
              {fieldErrors.email ? (
                <Text style={[styles.fieldError, { color: colors.danger }]}>
                  {fieldErrors.email}
                </Text>
              ) : null}
            </View>

            <View style={styles.field}>
              <Text style={[styles.label, { color: colors.textMuted }]}>
                Password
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
                  ref={passwordRef}
                  value={password}
                  onChangeText={(text) => {
                    setPassword(text);
                    clearFieldError("password");
                  }}
                  onFocus={() => setFocusedField("password")}
                  onBlur={() => setFocusedField(null)}
                  placeholder={isLogin ? "Your password" : "At least 6 characters"}
                  placeholderTextColor={colors.textMuted}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  textContentType={isLogin ? "password" : "newPassword"}
                  autoComplete={isLogin ? "current-password" : "new-password"}
                  returnKeyType="done"
                  onSubmitEditing={() => void handleSubmit()}
                  style={[styles.passwordInput, { color: colors.text }]}
                />
                <Pressable
                  onPress={() => setShowPassword((prev) => !prev)}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel={
                    showPassword ? "Hide password" : "Show password"
                  }
                >
                  <Ionicons
                    name={showPassword ? "eye-off-outline" : "eye-outline"}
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
              {isLogin ? (
                <Pressable
                  onPress={openForgotPasswordModal}
                  disabled={isBusy}
                  hitSlop={8}
                  accessibilityRole="button"
                  style={styles.forgotLinkWrap}
                >
                  <Text style={[styles.forgotLinkText, { color: colors.primary }]}>
                    Forgot password?
                  </Text>
                </Pressable>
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
                <Text style={[styles.errorBannerText, { color: colors.danger }]}>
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
                <Text style={[styles.noticeText, { color: colors.accentText }]}>
                  {notice}
                </Text>
              </View>
            ) : null}

            <Pressable
              onPress={() => void handleSubmit()}
              disabled={isBusy}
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
                  style={[styles.primaryButtonText, { color: colors.onPrimary }]}
                >
                  {isLogin ? "Log in" : "Sign up"}
                </Text>
              )}
            </Pressable>

            {ENABLE_SOCIAL_LOGIN ? (
              <>
                <View style={styles.dividerRow}>
                  <View
                    style={[
                      styles.dividerLine,
                      { backgroundColor: colors.border },
                    ]}
                  />
                  <Text
                    style={[styles.dividerText, { color: colors.textMuted }]}
                  >
                    or
                  </Text>
                  <View
                    style={[
                      styles.dividerLine,
                      { backgroundColor: colors.border },
                    ]}
                  />
                </View>

                <Pressable
                  onPress={() => void handleGoogleLogin()}
                  disabled={isBusy}
                  accessibilityRole="button"
                  accessibilityLabel="Continue with Google"
                  style={({ pressed }) => [
                    styles.googleButton,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                    },
                    (pressed || isGoogleLoading) && styles.pressed,
                  ]}
                >
                  {isGoogleLoading ? (
                    <ActivityIndicator size="small" color={colors.primary} />
                  ) : (
                    <>
                      <Ionicons
                        name="logo-google"
                        size={18}
                        color={colors.text}
                      />
                      <Text
                        style={[styles.googleButtonText, { color: colors.text }]}
                      >
                        Continue with Google
                      </Text>
                    </>
                  )}
                </Pressable>
              </>
            ) : null}
          </FadeInUp>

          {/* Bottom switch link */}
          <FadeInUp delay={140} style={styles.footer}>
            <Text style={[styles.footerText, { color: colors.textMuted }]}>
              {isLogin
                ? "Don't have an account?"
                : "Already have an account?"}
            </Text>
            <Pressable
              onPress={() => switchMode(isLogin ? "signup" : "login")}
              hitSlop={10}
              accessibilityRole="button"
            >
              <Text style={[styles.footerLink, { color: colors.primary }]}>
                {isLogin ? "Sign up" : "Log in"}
              </Text>
            </Pressable>
          </FadeInUp>
        </ScrollView>
      </TouchableWithoutFeedback>

      <Modal
        transparent
        visible={forgotOpen}
        animationType="fade"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => {
          if (!isSendingReset) setForgotOpen(false);
        }}
      >
        <KeyboardAvoidingView
          style={styles.resetBackdrop}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => {
              if (!isSendingReset) setForgotOpen(false);
            }}
          />
          <View
            style={[
              styles.resetCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <View style={styles.resetHeaderRow}>
              <Text style={[styles.resetTitle, { color: colors.text }]}>
                Reset password
              </Text>
              <Pressable
                onPress={() => {
                  if (!isSendingReset) setForgotOpen(false);
                }}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Close reset password dialog"
              >
                <Ionicons name="close" size={20} color={colors.textMuted} />
              </Pressable>
            </View>

            <Text style={[styles.resetSubtitle, { color: colors.textMuted }]}>
              Enter the email you use for Vestra and we&apos;ll send a reset link.
            </Text>

            <TextInput
              value={resetEmail}
              onChangeText={(text) => {
                setResetEmail(text);
                if (resetError) setResetError("");
              }}
              placeholder="you@example.com"
              placeholderTextColor={colors.textMuted}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              textContentType="emailAddress"
              autoComplete="email"
              returnKeyType="done"
              onSubmitEditing={() => void handleSendResetLink()}
              editable={!isSendingReset && !resetSent}
              style={[
                styles.input,
                {
                  color: colors.text,
                  backgroundColor: colors.background,
                  borderColor: resetError ? colors.danger : colors.border,
                },
              ]}
            />

            {resetError !== "" ? (
              <Text style={[styles.fieldError, { color: colors.danger }]}>
                {resetError}
              </Text>
            ) : null}

            {resetSent ? (
              <View
                style={[
                  styles.noticeBox,
                  {
                    backgroundColor: colors.accentSoft,
                    borderColor: colors.accent,
                  },
                ]}
              >
                <Text style={[styles.noticeText, { color: colors.accentText }]}>
                  {RESET_SENT_MESSAGE}
                </Text>
              </View>
            ) : null}

            <View style={styles.resetActionsRow}>
              <Pressable
                onPress={() => setForgotOpen(false)}
                disabled={isSendingReset}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.resetSecondaryBtn,
                  {
                    backgroundColor: colors.surfaceAlt,
                    borderColor: colors.border,
                  },
                  pressed && styles.pressed,
                ]}
              >
                <Text style={[styles.resetSecondaryText, { color: colors.text }]}>
                  {resetSent ? "Done" : "Cancel"}
                </Text>
              </Pressable>

              {!resetSent ? (
                <Pressable
                  onPress={() => void handleSendResetLink()}
                  disabled={isSendingReset}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.resetPrimaryBtn,
                    { backgroundColor: colors.primary },
                    (pressed || isSendingReset) && styles.pressed,
                  ]}
                >
                  {isSendingReset ? (
                    <ActivityIndicator size="small" color={colors.onPrimary} />
                  ) : (
                    <Text
                      style={[
                        styles.resetPrimaryText,
                        { color: colors.onPrimary },
                      ]}
                    >
                      Send reset link
                    </Text>
                  )}
                </Pressable>
              ) : null}
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    flexGrow: 1,
    paddingHorizontal: 22,
    gap: 24,
  },
  topBlock: {
    gap: 20,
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
  segmentedWrap: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    padding: 4,
    position: "relative",
  },
  segmentedSlider: {
    position: "absolute",
    left: 4,
    top: 4,
    bottom: 4,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  segmentBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
  },
  segmentText: {
    fontSize: 14,
    fontWeight: "700",
  },
  headingBlock: {
    gap: 6,
  },
  title: {
    fontSize: 30,
    fontWeight: "800",
    letterSpacing: -0.4,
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
  input: {
    height: 54,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    paddingHorizontal: 16,
    fontSize: 15.5,
  },
  passwordWrap: {
    height: 54,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  passwordInput: {
    flex: 1,
    fontSize: 15.5,
  },
  fieldError: {
    fontSize: 12.5,
    fontWeight: "600",
  },
  forgotLinkWrap: {
    alignSelf: "flex-end",
    paddingTop: 2,
  },
  forgotLinkText: {
    fontSize: 13,
    fontWeight: "700",
  },
  resetBackdrop: {
    flex: 1,
    justifyContent: "center",
    padding: 20,
    backgroundColor: "rgba(17, 13, 24, 0.54)",
  },
  resetCard: {
    borderWidth: 1,
    borderRadius: RADIUS.sharp,
    padding: 18,
    gap: 12,
  },
  resetHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  resetTitle: {
    fontSize: 18,
    fontWeight: "800",
  },
  resetSubtitle: {
    fontSize: 13.5,
    lineHeight: 19,
  },
  resetActionsRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: 4,
  },
  resetSecondaryBtn: {
    borderWidth: 1,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 16,
    paddingVertical: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  resetSecondaryText: {
    fontSize: 14,
    fontWeight: "700",
  },
  resetPrimaryBtn: {
    borderRadius: RADIUS.pill,
    paddingHorizontal: 18,
    paddingVertical: 10,
    minWidth: 132,
    alignItems: "center",
    justifyContent: "center",
  },
  resetPrimaryText: {
    fontSize: 14,
    fontWeight: "700",
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderRadius: RADIUS.sharp,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 18,
  },
  noticeBox: {
    borderWidth: 1,
    borderRadius: RADIUS.sharp,
    padding: 12,
  },
  noticeText: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "500",
  },
  primaryButton: {
    height: 54,
    borderRadius: RADIUS.pill,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
  },
  primaryButtonText: {
    fontSize: 16,
    fontWeight: "700",
  },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 4,
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
  dividerText: {
    fontSize: 12.5,
    fontWeight: "600",
  },
  googleButton: {
    height: 52,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  googleButtonText: {
    fontSize: 15,
    fontWeight: "600",
  },
  pressed: {
    opacity: 0.85,
  },
  footer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
    marginTop: "auto",
    paddingTop: 8,
  },
  footerText: {
    fontSize: 14,
  },
  footerLink: {
    fontSize: 14,
    fontWeight: "700",
  },
});
