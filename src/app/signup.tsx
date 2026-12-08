import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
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
import { useTheme } from "@/theme/ThemeProvider";

export default function SignUpScreen() {
  const { colors } = useTheme();
  const { signUp } = useAuth();
  const insets = useSafeAreaInsets();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSignUp() {
    if (isSubmitting) return;

    if (!name.trim()) {
      setError("Enter your name.");
      return;
    }
    if (!email.trim()) {
      setError("Enter your email address.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setError("");
    setNotice("");
    setIsSubmitting(true);
    try {
      const result = await signUp(email, password, name);
      if (result.error) {
        setError(result.error);
      } else if (result.needsEmailConfirmation) {
        setNotice(
          "Account created! Check your email to confirm your address, then log in."
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={[styles.flex, { backgroundColor: colors.background }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: Math.max(insets.top, 24) + 28,
            paddingBottom: Math.max(insets.bottom, 24) + 24,
          },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <FadeInUp style={styles.header}>
          <View style={[styles.badge, { backgroundColor: colors.primary }]}>
            <Ionicons name="sparkles-outline" size={28} color={colors.onPrimary} />
          </View>
          <Text style={[styles.title, { color: colors.text }]}>Create account</Text>
          <Text style={[styles.subtitle, { color: colors.textMuted }]}>
            Start organizing your wardrobe with Vestra
          </Text>
        </FadeInUp>

        <FadeInUp delay={80} style={styles.form}>
          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.textMuted }]}>NAME</Text>
            <TextInput
              value={name}
              onChangeText={(text) => {
                setName(text);
                setError("");
              }}
              placeholder="Your name"
              placeholderTextColor={colors.textMuted}
              textContentType="name"
              style={[
                styles.input,
                {
                  color: colors.text,
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            />
          </View>

          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.textMuted }]}>EMAIL</Text>
            <TextInput
              value={email}
              onChangeText={(text) => {
                setEmail(text);
                setError("");
              }}
              placeholder="you@example.com"
              placeholderTextColor={colors.textMuted}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              textContentType="emailAddress"
              style={[
                styles.input,
                {
                  color: colors.text,
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            />
          </View>

          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.textMuted }]}>PASSWORD</Text>
            <View
              style={[
                styles.passwordWrap,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <TextInput
                value={password}
                onChangeText={(text) => {
                  setPassword(text);
                  setError("");
                }}
                placeholder="At least 6 characters"
                placeholderTextColor={colors.textMuted}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                textContentType="newPassword"
                onSubmitEditing={handleSignUp}
                style={[styles.passwordInput, { color: colors.text }]}
              />
              <Pressable
                onPress={() => setShowPassword((prev) => !prev)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={showPassword ? "Hide password" : "Show password"}
              >
                <Ionicons
                  name={showPassword ? "eye-off-outline" : "eye-outline"}
                  size={20}
                  color={colors.textMuted}
                />
              </Pressable>
            </View>
          </View>

          {error !== "" && (
            <Text style={[styles.error, { color: colors.danger }]}>{error}</Text>
          )}

          {notice !== "" && (
            <View
              style={[
                styles.noticeBox,
                { backgroundColor: colors.accentSoft, borderColor: colors.accent },
              ]}
            >
              <Text style={[styles.noticeText, { color: colors.accentText }]}>
                {notice}
              </Text>
            </View>
          )}

          <Pressable
            onPress={handleSignUp}
            disabled={isSubmitting}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.button,
              { backgroundColor: colors.primary },
              pressed && styles.pressed,
            ]}
          >
            {isSubmitting ? (
              <ActivityIndicator color={colors.onPrimary} />
            ) : (
              <Text style={[styles.buttonText, { color: colors.onPrimary }]}>
                Sign up
              </Text>
            )}
          </Pressable>
        </FadeInUp>

        <FadeInUp delay={160} style={styles.footer}>
          <Text style={[styles.footerText, { color: colors.textMuted }]}>
            Already have an account?
          </Text>
          <Pressable onPress={() => router.replace("/login")} hitSlop={8}>
            <Text style={[styles.link, { color: colors.primary }]}>Log in</Text>
          </Pressable>
        </FadeInUp>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    flexGrow: 1,
    paddingHorizontal: 20,
    justifyContent: "center",
    gap: 28,
  },
  header: { alignItems: "center", gap: 8 },
  badge: {
    width: 60,
    height: 60,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  title: { fontSize: 28, fontWeight: "800" },
  subtitle: { fontSize: 14, textAlign: "center" },
  form: { gap: 16 },
  field: { gap: 8 },
  label: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.8,
  },
  input: {
    height: 50,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 15,
  },
  passwordWrap: {
    height: 50,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  passwordInput: {
    flex: 1,
    fontSize: 15,
  },
  error: { fontSize: 13, fontWeight: "600" },
  noticeBox: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
  },
  noticeText: { fontSize: 13, lineHeight: 19 },
  button: {
    height: 52,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
  },
  buttonText: { fontSize: 16, fontWeight: "700" },
  pressed: { opacity: 0.85 },
  footer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
  },
  footerText: { fontSize: 14 },
  link: { fontSize: 14, fontWeight: "700" },
});
