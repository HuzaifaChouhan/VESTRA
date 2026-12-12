import { Ionicons } from "@expo/vector-icons";
import { StatusBar } from "expo-status-bar";
import { type ComponentRef, useEffect, useRef, useState } from "react";
import {
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  PHOTO_TUTORIAL_TIPS,
  type PhotoTutorialTip,
} from "@/constants/photoTutorial";
import { RADIUS } from "@/constants/radius";
import { useTheme } from "@/theme/ThemeProvider";

const SERIF_FONT = Platform.select({
  ios: "Georgia",
  android: "serif",
  default: "Georgia, serif",
});

type PhotoTutorialModalProps = {
  visible: boolean;
  onClose: () => void;
};

function ExampleSlot({
  kind,
  hint,
  icon,
  source,
}: {
  kind: "good" | "bad";
  hint: string;
  icon: PhotoTutorialTip["goodIcon"];
  source: PhotoTutorialTip["goodImage"];
}) {
  const { colors } = useTheme();
  const isGood = kind === "good";
  const label = isGood ? "Good" : "Not good";
  const badgeBg = isGood ? colors.accentSoft : colors.surfaceAlt;
  const badgeColor = isGood ? colors.accentText : colors.danger;
  const frameBorder = isGood ? colors.accent : colors.border;

  return (
    <View
      style={[
        styles.slotCard,
        { backgroundColor: colors.surface, borderColor: frameBorder },
      ]}
    >
      {source ? (
        <Image source={source} style={styles.slotImage} resizeMode="cover" />
      ) : (
        <View
          style={[
            styles.slotPlaceholder,
            {
              backgroundColor: isGood
                ? colors.accentSoft
                : colors.surfaceAlt,
            },
          ]}
        >
          <View
            style={[
              styles.slotIconCircle,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <Ionicons name={icon} size={28} color={badgeColor} />
          </View>
          <Text
            style={[styles.slotHint, { color: colors.textMuted }]}
            numberOfLines={2}
          >
            {hint}
          </Text>
        </View>
      )}

      {/* Label badge overlaid in top-left corner */}
      <View
        style={[
          styles.overlayLabelPill,
          { backgroundColor: badgeBg, borderColor: frameBorder },
        ]}
      >
        <Text style={[styles.slotLabelText, { color: badgeColor }]}>
          {label}
        </Text>
      </View>

      {/* Check / cross badge in top-right corner */}
      <View
        style={[
          styles.cornerBadge,
          { backgroundColor: isGood ? "#2E8B57" : colors.danger },
        ]}
      >
        <Ionicons
          name={isGood ? "checkmark" : "close"}
          size={14}
          color="#FFFFFF"
        />
      </View>
    </View>
  );
}

export function PhotoTutorialModal({
  visible,
  onClose,
}: PhotoTutorialModalProps) {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [currentPage, setCurrentPage] = useState(0);

  const pageWidth = Math.max(screenWidth, 1);
  const totalPages = PHOTO_TUTORIAL_TIPS.length;
  const isLastPage = currentPage >= totalPages - 1;

  useEffect(() => {
    if (!visible) return;
    setCurrentPage(0);
    const id = requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ x: 0, animated: false });
    });
    return () => cancelAnimationFrame(id);
  }, [visible]);

  function handleScrollEnd(event: NativeSyntheticEvent<NativeScrollEvent>) {
    const offsetX = event.nativeEvent.contentOffset.x;
    const nextIndex = Math.round(offsetX / pageWidth);
    const clamped = Math.max(0, Math.min(totalPages - 1, nextIndex));
    setCurrentPage(clamped);
  }

  function handleNext() {
    if (!isLastPage) {
      const nextIndex = currentPage + 1;
      setCurrentPage(nextIndex);
      scrollRef.current?.scrollTo({
        x: nextIndex * pageWidth,
        animated: true,
      });
      return;
    }
    onClose();
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      statusBarTranslucent
      navigationBarTranslucent
      transparent={false}
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.container,
          {
            backgroundColor: colors.background,
            paddingTop: Math.max(insets.top, 16),
            paddingBottom: Math.max(insets.bottom, 20),
          },
        ]}
      >
        <StatusBar style={isDark ? "light" : "dark"} />

        {/* Top bar with step counter + Skip */}
        <View style={styles.topBar}>
          <View
            style={[styles.stepPill, { backgroundColor: colors.glassActive }]}
          >
            <Text style={[styles.stepPillText, { color: colors.primary }]}>
              TIP {currentPage + 1} OF {totalPages}
            </Text>
          </View>

          {!isLastPage ? (
            <Pressable
              onPress={onClose}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Skip photo tips"
              style={({ pressed }) => [
                styles.skipBtn,
                pressed && styles.pressed,
              ]}
            >
              <Text style={[styles.skipText, { color: colors.textMuted }]}>
                Skip
              </Text>
            </Pressable>
          ) : (
            <View style={styles.skipSpacer} />
          )}
        </View>

        {/* 4 Swipeable Tip Pages */}
        <ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          bounces={false}
          overScrollMode="never"
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          onMomentumScrollEnd={handleScrollEnd}
          style={styles.pager}
        >
          {PHOTO_TUTORIAL_TIPS.map((tip) => (
            <View key={tip.id} style={[styles.page, { width: pageWidth }]}>
              <View style={styles.examplesStack}>
                <ExampleSlot
                  kind="good"
                  hint={tip.goodHint}
                  icon={tip.goodIcon}
                  source={tip.goodImage}
                />
                <ExampleSlot
                  kind="bad"
                  hint={tip.badHint}
                  icon={tip.badIcon}
                  source={tip.badImage}
                />
              </View>

              <View style={styles.copyBlock}>
                <Text style={[styles.title, { color: colors.text }]}>
                  {tip.title}
                </Text>
                <Text style={[styles.description, { color: colors.textMuted }]}>
                  {tip.description}
                </Text>
              </View>
            </View>
          ))}
        </ScrollView>

        {/* Footer: Dots + Next / Got it */}
        <View style={styles.footer}>
          <View style={styles.dotsRow}>
            {PHOTO_TUTORIAL_TIPS.map((tip, index) => {
              const active = index === currentPage;
              return (
                <View
                  key={tip.id}
                  style={[
                    styles.dot,
                    {
                      width: active ? 22 : 8,
                      backgroundColor: active ? colors.primary : colors.border,
                    },
                  ]}
                />
              );
            })}
          </View>

          <Pressable
            onPress={handleNext}
            accessibilityRole="button"
            accessibilityLabel={isLastPage ? "Got it" : "Next tip"}
            style={({ pressed }) => [
              styles.primaryBtn,
              { backgroundColor: colors.primary },
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.primaryBtnText, { color: colors.onPrimary }]}>
              {isLastPage ? "Got it" : "Next"}
            </Text>
            {!isLastPage && (
              <Ionicons
                name="arrow-forward"
                size={16}
                color={colors.onPrimary}
              />
            )}
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 10,
  },
  stepPill: {
    borderRadius: RADIUS.pill,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  stepPillText: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.9,
  },
  skipBtn: {
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  skipSpacer: {
    width: 44,
    height: 30,
  },
  skipText: {
    fontSize: 15,
    fontWeight: "600",
  },
  pager: {
    flex: 1,
  },
  page: {
    flex: 1,
    paddingHorizontal: 18,
    paddingBottom: 6,
    gap: 14,
  },
  examplesStack: {
    flex: 1,
    gap: 10,
  },
  slotCard: {
    flex: 1,
    width: "100%",
    borderRadius: RADIUS.sharp,
    borderWidth: 1.5,
    overflow: "hidden",
  },
  slotImage: {
    width: "100%",
    height: "100%",
  },
  slotPlaceholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 12,
    gap: 10,
  },
  slotIconCircle: {
    width: 56,
    height: 56,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  slotHint: {
    fontSize: 12.5,
    fontWeight: "600",
    textAlign: "center",
    lineHeight: 17,
  },
  overlayLabelPill: {
    position: "absolute",
    top: 10,
    left: 10,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    paddingHorizontal: 11,
    paddingVertical: 4,
  },
  slotLabelText: {
    fontSize: 12,
    fontWeight: "700",
  },
  cornerBadge: {
    position: "absolute",
    top: 10,
    right: 10,
    width: 24,
    height: 24,
    borderRadius: RADIUS.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  copyBlock: {
    gap: 4,
    paddingHorizontal: 4,
  },
  title: {
    fontFamily: SERIF_FONT,
    fontSize: 25,
    fontWeight: "700",
    lineHeight: 30,
    letterSpacing: -0.3,
  },
  description: {
    fontSize: 14,
    lineHeight: 20,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  dotsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  dot: {
    height: 8,
    borderRadius: RADIUS.pill,
  },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 22,
    height: 46,
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: "700",
  },
  pressed: {
    opacity: 0.85,
  },
});
