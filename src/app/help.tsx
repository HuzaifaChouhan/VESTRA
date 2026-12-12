import { Ionicons } from "@expo/vector-icons";
import Constants from "expo-constants";
import * as Linking from "expo-linking";
import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Animated,
  Easing,
  LayoutAnimation,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { FadeInUp } from "@/components/FadeInUp";
import {
  PRIVACY_POLICY_URL,
  SUPPORT_EMAIL,
  TERMS_URL,
} from "@/constants/legal";
import { RADIUS } from "@/constants/radius";
import { useTheme } from "@/theme/ThemeProvider";

type FaqEntry = {
  question: string;
  answer: string;
};

const FAQ_ITEMS: readonly FaqEntry[] = [
  {
    question: "How do I add an item?",
    answer:
      "Tap the + button in the center of the bottom bar and choose Add item. Add a photo if you like, give it a name, pick a category and color, and tap Save item.",
  },
  {
    question: "How do I take a good photo?",
    answer:
      "Lay your item flat on a plain background in bright, even light. Make sure the whole item fits inside the frame and smooth out big folds or shadows.",
  },
  {
    question: "How do outfits work?",
    answer:
      "Tap + and choose Create outfit, or open the Outfits tab. Give your outfit a name, choose an occasion, select pieces from your wardrobe, and tap Save outfit. You can also tap the heart on any outfit to save it to Favorites.",
  },
  {
    question: "Why might a photo not appear?",
    answer:
      "Photos are loaded securely from private cloud storage. If your internet connection drops or a photo link expires after sitting open for a long time, pull down on the screen to refresh your wardrobe.",
  },
  {
    question: "Are there daily limits for AI features?",
    answer:
      "Yes. When AI tools like background removal, auto-tagging, and outfit suggestions become available, daily usage limits will apply so the app stays fast and reliable for everyone.",
  },
  {
    question: "How do I reset my password?",
    answer:
      "Password reset inside the app isn't available yet. If you're locked out of your account, reach out using Contact support below and include your account email.",
  },
  {
    question: "How do I delete my account?",
    answer:
      "Go to Profile, open Privacy, and tap Delete account at the bottom. You'll be asked to type DELETE to permanently remove your account, items, outfits, and photos.",
  },
  {
    question: "How do I contact support?",
    answer:
      "Use Contact support, Report a bug, or Suggest a feature in the section below. It opens your email app with your app version and device info already filled in.",
  },
];

const PHOTO_TIPS = [
  "Lay the item flat on a plain surface.",
  "Fit the whole piece in the frame.",
  "Use good light.",
  "Avoid folds and shadows.",
] as const;

function getAppVersion(): string {
  return Constants.expoConfig?.version ?? "1.0.0";
}

function getPlatformLabel(): string {
  if (Platform.OS === "ios") return "iOS";
  if (Platform.OS === "android") return "Android";
  return "Web";
}

async function openExternalUrl(url: string, label: string) {
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert("Could not open link", `Unable to open ${label} right now.`);
  }
}

async function openSupportEmail(subject: string) {
  const version = getAppVersion();
  const platform = getPlatformLabel();
  const body = [
    "Write your message below:",
    "",
    "",
    "---",
    `App version: ${version}`,
    `Platform: ${platform}`,
  ].join("\n");

  const mailtoUrl = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(
    subject
  )}&body=${encodeURIComponent(body)}`;

  try {
    await Linking.openURL(mailtoUrl);
  } catch {
    Alert.alert(
      "Could not open email app",
      `Send an email to ${SUPPORT_EMAIL} with subject "${subject}".`
    );
  }
}

function FaqRow({
  item,
  expanded,
  onToggle,
  isLast,
}: {
  item: FaqEntry;
  expanded: boolean;
  onToggle: () => void;
  isLast: boolean;
}) {
  const { colors } = useTheme();
  const progress = useRef(new Animated.Value(expanded ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(progress, {
      toValue: expanded ? 1 : 0,
      duration: 280,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [expanded, progress]);

  const rotate = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "180deg"],
  });

  return (
    <View
      style={
        !isLast && { borderBottomWidth: 1, borderBottomColor: colors.border }
      }
    >
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        style={styles.faqHeader}
      >
        <Text style={[styles.faqQuestion, { color: colors.text }]}>
          {item.question}
        </Text>
        <Animated.View style={{ transform: [{ rotate }] }}>
          <Ionicons name="chevron-down" size={18} color={colors.textMuted} />
        </Animated.View>
      </Pressable>

      {expanded && (
        <Animated.View style={[styles.faqBody, { opacity: progress }]}>
          <Text style={[styles.faqAnswer, { color: colors.textMuted }]}>
            {item.answer}
          </Text>
        </Animated.View>
      )}
    </View>
  );
}

export default function HelpScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const appVersion = getAppVersion();

  function handleToggleFaq(index: number) {
    LayoutAnimation.configureNext({
      duration: 280,
      create: {
        type: LayoutAnimation.Types.easeInEaseOut,
        property: LayoutAnimation.Properties.opacity,
      },
      update: {
        type: LayoutAnimation.Types.easeInEaseOut,
      },
      delete: {
        type: LayoutAnimation.Types.easeInEaseOut,
        property: LayoutAnimation.Properties.opacity,
      },
    });
    setOpenIndex((current) => (current === index ? null : index));
  }

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[
        styles.content,
        { paddingBottom: Math.max(insets.bottom, 24) + 16 },
      ]}
    >
      {/* Frequently asked questions */}
      <FadeInUp style={styles.section}>
        <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>
          Frequently asked questions
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          {FAQ_ITEMS.map((item, index) => (
            <FaqRow
              key={item.question}
              item={item}
              expanded={openIndex === index}
              onToggle={() => handleToggleFaq(index)}
              isLast={index === FAQ_ITEMS.length - 1}
            />
          ))}
        </View>
      </FadeInUp>

      {/* Photo tips */}
      <FadeInUp delay={70} style={styles.section}>
        <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>
          Photo tips
        </Text>
        <View
          style={[
            styles.card,
            styles.tipsCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          {PHOTO_TIPS.map((tip) => (
            <View key={tip} style={styles.tipRow}>
              <Ionicons
                name="checkmark-circle-outline"
                size={18}
                color={colors.primary}
              />
              <Text style={[styles.tipText, { color: colors.text }]}>{tip}</Text>
            </View>
          ))}
        </View>
      </FadeInUp>

      {/* Contact support */}
      <FadeInUp delay={140} style={styles.section}>
        <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>
          Contact support
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Pressable
            onPress={() => void openSupportEmail("VESTRA support")}
            accessibilityRole="button"
            style={[
              styles.row,
              { borderBottomWidth: 1, borderBottomColor: colors.border },
            ]}
          >
            <Ionicons name="mail-outline" size={20} color={colors.textMuted} />
            <Text style={[styles.rowLabel, { color: colors.text }]}>
              Contact support
            </Text>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>

          <Pressable
            onPress={() => void openSupportEmail("VESTRA bug report")}
            accessibilityRole="button"
            style={[
              styles.row,
              { borderBottomWidth: 1, borderBottomColor: colors.border },
            ]}
          >
            <Ionicons name="bug-outline" size={20} color={colors.textMuted} />
            <Text style={[styles.rowLabel, { color: colors.text }]}>
              Report a bug
            </Text>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>

          <Pressable
            onPress={() => void openSupportEmail("VESTRA feature suggestion")}
            accessibilityRole="button"
            style={styles.row}
          >
            <Ionicons name="bulb-outline" size={20} color={colors.textMuted} />
            <Text style={[styles.rowLabel, { color: colors.text }]}>
              Suggest a feature
            </Text>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>
        </View>
      </FadeInUp>

      {/* About */}
      <FadeInUp delay={210} style={styles.section}>
        <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>
          About
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View
            style={[
              styles.row,
              { borderBottomWidth: 1, borderBottomColor: colors.border },
            ]}
          >
            <Ionicons
              name="information-circle-outline"
              size={20}
              color={colors.textMuted}
            />
            <Text style={[styles.rowLabel, { color: colors.text }]}>
              App version
            </Text>
            <Text style={[styles.versionValue, { color: colors.textMuted }]}>
              {appVersion}
            </Text>
          </View>

          <Pressable
            onPress={() =>
              void openExternalUrl(PRIVACY_POLICY_URL, "Privacy policy")
            }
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
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 20 },
  section: { gap: 8 },
  sectionLabel: { fontSize: 13 },
  card: { borderWidth: 1, borderRadius: RADIUS.sharp, overflow: "hidden" },
  faqHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  faqQuestion: { flex: 1, fontSize: 15, fontWeight: "500" },
  faqBody: {
    paddingHorizontal: 16,
    paddingBottom: 14,
  },
  faqAnswer: { fontSize: 14, lineHeight: 20 },
  tipsCard: { padding: 16, gap: 10 },
  tipRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  tipText: { flex: 1, fontSize: 14, lineHeight: 20 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  rowLabel: { flex: 1, fontSize: 15 },
  versionValue: { fontSize: 14, fontWeight: "600" },
});
