import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  AppState,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from "react-native";
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";

import { useAuth } from "@/auth/AuthProvider";
import { FadeInUp } from "@/components/FadeInUp";
import type { Outfit, WardrobeItem } from "@/constants/wardrobe";
import { useProfile } from "@/profile/ProfileProvider";
import { useTheme } from "@/theme/ThemeProvider";

const DISMISS_KEY_PREFIX = "vestra.getStartedDismissed.v1:";
const CARD_GAP = 22;
const CELEBRATION_MS = 1500;

type GetStartedCardProps = {
  items: WardrobeItem[];
  outfits: Outfit[];
  itemsLoading: boolean;
  outfitsLoading: boolean;
  onWeatherPermissionGranted: () => void;
};

type StepConfig = {
  id: string;
  title: string;
  subtitle: string;
  done: boolean;
  onPress: () => void;
};

const CONFETTI_PARTICLES = [
  { angleDeg: -150, dist: 86, size: 7, delay: 0, colorKey: "primary" },
  { angleDeg: -125, dist: 102, size: 8, delay: 40, colorKey: "accent" },
  { angleDeg: -100, dist: 76, size: 6, delay: 20, colorKey: "pink" },
  { angleDeg: -75, dist: 106, size: 8, delay: 50, colorKey: "mint" },
  { angleDeg: -45, dist: 92, size: 7, delay: 15, colorKey: "primary" },
  { angleDeg: -20, dist: 82, size: 6, delay: 60, colorKey: "accent" },
  { angleDeg: 15, dist: 94, size: 7, delay: 30, colorKey: "mint" },
  { angleDeg: 45, dist: 78, size: 6, delay: 45, colorKey: "pink" },
  { angleDeg: 135, dist: 84, size: 7, delay: 25, colorKey: "accent" },
  { angleDeg: 162, dist: 92, size: 6, delay: 55, colorKey: "primary" },
  { angleDeg: -168, dist: 72, size: 6, delay: 35, colorKey: "mint" },
  { angleDeg: 28, dist: 110, size: 8, delay: 10, colorKey: "primary" },
] as const;

function ConfettiPiece({
  angleDeg,
  dist,
  size,
  delay,
  color,
  progress,
}: {
  angleDeg: number;
  dist: number;
  size: number;
  delay: number;
  color: string;
  progress: SharedValue<number>;
}) {
  const rad = (angleDeg * Math.PI) / 180;
  const targetX = Math.cos(rad) * dist;
  const targetY = Math.sin(rad) * dist * 0.68;

  const pieceStyle = useAnimatedStyle(() => {
    const delayed = Math.max(
      0,
      Math.min(1, (progress.value - delay / 1000) / (1 - delay / 1000))
    );
    const burst = Math.min(1, delayed * 1.45);
    const opacity = interpolate(
      delayed,
      [0, 0.14, 0.72, 1],
      [0, 1, 0.9, 0],
      Extrapolation.CLAMP
    );

    return {
      opacity,
      transform: [
        { translateX: targetX * burst },
        { translateY: targetY * burst + delayed * 14 },
        { rotateZ: `${delayed * 260}deg` },
        { scale: interpolate(burst, [0, 0.35, 1], [0.2, 1.15, 0.85]) },
      ],
    };
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: "absolute",
          width: size,
          height: size * 1.4,
          borderRadius: size / 2,
          backgroundColor: color,
        },
        pieceStyle,
      ]}
    />
  );
}

function CelebrationState() {
  const { colors, isDark } = useTheme();
  const burstProgress = useSharedValue(0);
  const badgeScale = useSharedValue(0.4);
  const haloScale = useSharedValue(0.6);

  useEffect(() => {
    burstProgress.value = withTiming(1, {
      duration: 1200,
      easing: Easing.out(Easing.cubic),
    });
    badgeScale.value = withSpring(1, { damping: 10, stiffness: 180 });
    haloScale.value = withSequence(
      withTiming(1.22, { duration: 480, easing: Easing.out(Easing.cubic) }),
      withTiming(1.04, { duration: 450, easing: Easing.inOut(Easing.ease) })
    );
  }, [badgeScale, burstProgress, haloScale]);

  const badgeStyle = useAnimatedStyle(() => ({
    transform: [{ scale: badgeScale.value }],
  }));

  const haloStyle = useAnimatedStyle(() => ({
    transform: [{ scale: haloScale.value }],
    opacity: interpolate(
      burstProgress.value,
      [0, 0.25, 1],
      [0.2, 1, 0.65],
      Extrapolation.CLAMP
    ),
  }));

  const particlePalette = useMemo(
    () => ({
      primary: colors.primary,
      accent: colors.accent,
      pink: isDark ? "#F472B6" : "#EC4899",
      mint: isDark ? "#4ADE80" : "#16A34A",
    }),
    [colors.accent, colors.primary, isDark]
  );

  const glowHex = colors.primary;

  return (
    <View style={styles.celebrationWrap}>
      <View style={styles.celebrationStage}>
        <Animated.View
          pointerEvents="none"
          style={[styles.celebrationHalo, haloStyle]}
        >
          {[
            { size: 156, opacity: isDark ? 0.05 : 0.04 },
            { size: 120, opacity: isDark ? 0.09 : 0.06 },
            { size: 88, opacity: isDark ? 0.14 : 0.09 },
          ].map((ring) => (
            <View
              key={ring.size}
              style={{
                position: "absolute",
                width: ring.size,
                height: ring.size,
                borderRadius: ring.size / 2,
                backgroundColor: glowHex,
                opacity: ring.opacity,
              }}
            />
          ))}
        </Animated.View>

        {CONFETTI_PARTICLES.map((particle, idx) => (
          <ConfettiPiece
            key={idx}
            angleDeg={particle.angleDeg}
            dist={particle.dist}
            size={particle.size}
            delay={particle.delay}
            color={particlePalette[particle.colorKey]}
            progress={burstProgress}
          />
        ))}

        <Animated.View
          style={[
            styles.celebrationBadge,
            { backgroundColor: colors.primary },
            badgeStyle,
          ]}
        >
          <Ionicons name="checkmark" size={28} color={colors.onPrimary} />
        </Animated.View>
      </View>

      <Text style={[styles.celebrationTitle, { color: colors.text }]}>
        You&apos;re all set!
      </Text>
      <Text style={[styles.celebrationSub, { color: colors.textMuted }]}>
        Your wardrobe is ready. Have fun styling today.
      </Text>
    </View>
  );
}

/**
 * Onboarding checklist displayed on Home for users with incomplete setup steps.
 * Computes completion purely from real wardrobe/profile/location state, never
 * flashes before data resolves, and collapses smoothly when dismissed or finished.
 */
export function GetStartedCard({
  items,
  outfits,
  itemsLoading,
  outfitsLoading,
  onWeatherPermissionGranted,
}: GetStartedCardProps) {
  const { user } = useAuth();
  const { profile, isLoading: profileLoading } = useProfile();
  const { colors, isDark } = useTheme();

  const userId = user?.id ?? "guest";
  const dismissKey = `${DISMISS_KEY_PREFIX}${userId}`;

  const [dismissLoaded, setDismissLoaded] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);
  const [locationChecked, setLocationChecked] = useState(false);
  const [locationGranted, setLocationGranted] = useState(false);
  const [isCelebrating, setIsCelebrating] = useState(false);
  const [celebrationHeight, setCelebrationHeight] = useState<number | null>(null);
  const [hasExited, setHasExited] = useState(false);

  const sawIncompleteRef = useRef(false);
  const triggeredExitRef = useRef(false);
  const cardHeightRef = useRef<number | null>(null);
  const trackWidth = useSharedValue(0);
  const progressValue = useSharedValue(0);
  const isCollapsing = useSharedValue(0);
  const startHeight = useSharedValue(0);
  const collapseFactor = useSharedValue(1);

  const persistDismiss = useCallback(() => {
    void AsyncStorage.setItem(dismissKey, "true").catch(() => {});
  }, [dismissKey]);

  // Reset per-user state cleanly when switching accounts.
  useEffect(() => {
    let cancelled = false;
    sawIncompleteRef.current = false;
    triggeredExitRef.current = false;
    setDismissLoaded(false);
    setIsDismissed(false);
    setIsCelebrating(false);
    setHasExited(false);
    isCollapsing.value = 0;
    collapseFactor.value = 1;

    AsyncStorage.getItem(dismissKey)
      .then((value) => {
        if (!cancelled) {
          setIsDismissed(value === "true");
          setDismissLoaded(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setDismissLoaded(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [collapseFactor, dismissKey, isCollapsing]);

  const checkLocationPermission = useCallback(async () => {
    try {
      const perm = await Location.getForegroundPermissionsAsync();
      const granted = perm.status === "granted";
      setLocationGranted((prev) => {
        if (!prev && granted) {
          onWeatherPermissionGranted();
        }
        return granted;
      });
    } catch {
      // Treat errors as ungranted without blocking the checklist.
    } finally {
      setLocationChecked(true);
    }
  }, [onWeatherPermissionGranted]);

  useEffect(() => {
    void checkLocationPermission();
  }, [checkLocationPermission]);

  // Re-check permission whenever Home regains focus or returns from OS settings.
  useFocusEffect(
    useCallback(() => {
      void checkLocationPermission();
    }, [checkLocationPermission])
  );

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        void checkLocationPermission();
      }
    });
    return () => subscription.remove();
  }, [checkLocationPermission]);

  const handleRequestLocation = useCallback(async () => {
    try {
      const existing = await Location.getForegroundPermissionsAsync();
      if (existing.status === "granted") {
        setLocationGranted(true);
        onWeatherPermissionGranted();
        return;
      }

      if (!existing.canAskAgain) {
        Alert.alert(
          "Turn on location",
          "Enable location permission in your device settings to show local weather on Home.",
          [
            { text: "Cancel", style: "cancel" },
            { text: "Open settings", onPress: () => void Linking.openSettings() },
          ]
        );
        return;
      }

      const requested = await Location.requestForegroundPermissionsAsync();
      if (requested.status === "granted") {
        setLocationGranted(true);
        onWeatherPermissionGranted();
      }
    } catch {
      Alert.alert("Location", "Could not request location permission.");
    }
  }, [onWeatherPermissionGranted]);

  const steps: StepConfig[] = useMemo(() => {
    const itemCount = Math.min(items.length, 5);
    const hasFavorite = items.some((item) => Boolean(item.isFavorite));
    const hasProfileDone =
      Boolean(profile.name.trim()) &&
      Boolean(profile.avatarPath || profile.avatarUri);

    return [
      {
        id: "items",
        title: "Add your first 5 items",
        subtitle: `${itemCount}/5 added · Build your digital closet`,
        done: items.length >= 5,
        onPress: () => router.push("/add-item"),
      },
      {
        id: "outfit",
        title: "Create your first outfit",
        subtitle: "Pair pieces into a styled look",
        done: outfits.length >= 1,
        onPress: () => router.push("/create-outfit"),
      },
      {
        id: "favorite",
        title: "Favorite a piece you love",
        subtitle: "Tap the heart on any item in Wardrobe",
        done: hasFavorite,
        onPress: () => router.navigate("/wardrobe"),
      },
      {
        id: "profile",
        title: "Finish your profile",
        subtitle: "Add your name and profile photo",
        done: hasProfileDone,
        onPress: () => router.push("/edit-profile"),
      },
      {
        id: "location",
        title: "Turn on location for weather",
        subtitle: "See live temp & layer tips at the top",
        done: locationGranted,
        onPress: () => void handleRequestLocation(),
      },
    ];
  }, [
    handleRequestLocation,
    items,
    locationGranted,
    outfits.length,
    profile.avatarPath,
    profile.avatarUri,
    profile.name,
  ]);

  const completedCount = useMemo(
    () => steps.filter((step) => step.done).length,
    [steps]
  );
  const totalCount = steps.length;
  const allComplete = completedCount === totalCount;
  const nextStepId = steps.find((step) => !step.done)?.id ?? null;

  const isHydrated =
    Boolean(user) &&
    !itemsLoading &&
    !outfitsLoading &&
    !profileLoading &&
    dismissLoaded &&
    locationChecked;

  const beginCollapseExit = useCallback(() => {
    if (triggeredExitRef.current) return;
    triggeredExitRef.current = true;
    setIsDismissed(true);
    persistDismiss();

    startHeight.value = cardHeightRef.current ?? 320;
    isCollapsing.value = 1;
    collapseFactor.value = withTiming(
      0,
      { duration: 300, easing: Easing.out(Easing.cubic) },
      (finished) => {
        if (finished) {
          runOnJS(setHasExited)(true);
        }
      }
    );
  }, [collapseFactor, isCollapsing, persistDismiss, startHeight]);

  // Smoothly animate progress bar fill on any count update.
  useEffect(() => {
    if (!isHydrated) return;
    progressValue.value = withTiming(completedCount / totalCount, {
      duration: 420,
      easing: Easing.out(Easing.cubic),
    });
  }, [completedCount, isHydrated, progressValue, totalCount]);

  // Handle initial-complete vs just-finished transition without flashing.
  useEffect(() => {
    if (!isHydrated || isDismissed || hasExited) return;

    if (!allComplete) {
      sawIncompleteRef.current = true;
      return;
    }

    if (!sawIncompleteRef.current) {
      // Existing user already had every step done: keep completely hidden.
      persistDismiss();
      setIsDismissed(true);
      setHasExited(true);
      return;
    }

    if (!isCelebrating && !triggeredExitRef.current) {
      setCelebrationHeight(cardHeightRef.current);
      setIsCelebrating(true);
      persistDismiss();
      const timer = setTimeout(() => {
        beginCollapseExit();
      }, CELEBRATION_MS);
      return () => clearTimeout(timer);
    }
  }, [
    allComplete,
    beginCollapseExit,
    hasExited,
    isCelebrating,
    isDismissed,
    isHydrated,
    persistDismiss,
  ]);

  const handleDismiss = useCallback(() => {
    if (triggeredExitRef.current) return;
    beginCollapseExit();
  }, [beginCollapseExit]);

  const handleCardLayout = useCallback((event: LayoutChangeEvent) => {
    const h = event.nativeEvent.layout.height;
    if (h > 0 && isCollapsing.value === 0) {
      cardHeightRef.current = h;
    }
  }, [isCollapsing]);

  const handleTrackLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const w = event.nativeEvent.layout.width;
      if (w > 0) {
        trackWidth.value = w;
      }
    },
    [trackWidth]
  );

  const outerAnimatedStyle = useAnimatedStyle(() => {
    if (isCollapsing.value === 0) {
      return {
        marginTop: CARD_GAP,
      };
    }
    return {
      height: startHeight.value * collapseFactor.value,
      marginTop: CARD_GAP * collapseFactor.value,
      opacity: collapseFactor.value,
      overflow: "hidden",
    };
  });

  const progressFillStyle = useAnimatedStyle(() => ({
    width: trackWidth.value * progressValue.value,
  }));

  // Do not render before all sources hydrate, or if already complete/dismissed.
  if (hasExited || !isHydrated) {
    return null;
  }
  if (!isCelebrating && (isDismissed || (allComplete && !sawIncompleteRef.current))) {
    return null;
  }

  const highlightBorder = isDark
    ? "rgba(160, 116, 245, 0.36)"
    : "rgba(109, 59, 201, 0.24)";

  return (
    <Animated.View style={[styles.outerWrap, outerAnimatedStyle]}>
      <FadeInUp delay={35}>
        <View
          onLayout={handleCardLayout}
          style={[
            styles.card,
            isCelebrating && celebrationHeight
              ? { minHeight: celebrationHeight, justifyContent: "center" }
              : null,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          {isCelebrating ? (
            <CelebrationState />
          ) : (
            <>
              <View style={styles.headerRow}>
                <View style={styles.headerLeft}>
                  <Text style={[styles.title, { color: colors.text }]}>
                    Get started
                  </Text>
                  <Text style={[styles.countText, { color: colors.textMuted }]}>
                    {completedCount} of {totalCount} done
                  </Text>
                </View>

                <Pressable
                  onPress={handleDismiss}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel="Dismiss get started checklist"
                  style={({ pressed }) => [
                    styles.dismissBtn,
                    { backgroundColor: colors.surfaceAlt },
                    pressed && styles.pressed,
                  ]}
                >
                  <Ionicons name="close" size={14} color={colors.textMuted} />
                </Pressable>
              </View>

              <View
                onLayout={handleTrackLayout}
                style={[
                  styles.progressTrack,
                  { backgroundColor: colors.surfaceAlt },
                ]}
              >
                <Animated.View
                  style={[
                    styles.progressFill,
                    { backgroundColor: colors.primary },
                    progressFillStyle,
                  ]}
                />
              </View>

              <View style={styles.stepList}>
                {steps.map((step) => {
                  const isNext = !step.done && step.id === nextStepId;
                  return (
                    <Pressable
                      key={step.id}
                      onPress={step.onPress}
                      accessibilityRole="button"
                      accessibilityState={{ checked: step.done }}
                      style={({ pressed }) => [
                        styles.stepRow,
                        isNext && {
                          backgroundColor: colors.glassActive,
                          borderColor: highlightBorder,
                        },
                        !isNext && styles.stepRowPlain,
                        pressed && styles.pressed,
                      ]}
                    >
                      {step.done ? (
                        <View
                          style={[
                            styles.checkCircleDone,
                            { backgroundColor: colors.primary },
                          ]}
                        >
                          <Ionicons
                            name="checkmark"
                            size={13}
                            color={colors.onPrimary}
                          />
                        </View>
                      ) : (
                        <View
                          style={[
                            styles.checkCircleOpen,
                            {
                              borderColor: isNext
                                ? colors.primary
                                : colors.border,
                            },
                          ]}
                        >
                          {isNext ? (
                            <View
                              style={[
                                styles.checkInnerDot,
                                { backgroundColor: colors.primary },
                              ]}
                            />
                          ) : null}
                        </View>
                      )}

                      <View style={styles.stepCopy}>
                        <Text
                          style={[
                            styles.stepTitle,
                            { color: step.done ? colors.textMuted : colors.text },
                            step.done && styles.stepTitleDone,
                            isNext && styles.stepTitleNext,
                          ]}
                          numberOfLines={1}
                        >
                          {step.title}
                        </Text>
                        <Text
                          style={[
                            styles.stepSub,
                            { color: colors.textMuted },
                            step.done && styles.stepSubDone,
                          ]}
                          numberOfLines={1}
                        >
                          {step.subtitle}
                        </Text>
                      </View>

                      {!step.done ? (
                        <Ionicons
                          name="chevron-forward"
                          size={16}
                          color={isNext ? colors.primary : colors.textMuted}
                        />
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            </>
          )}
        </View>
      </FadeInUp>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  outerWrap: {
    marginHorizontal: 16,
  },
  card: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
    gap: 12,
    overflow: "hidden",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  headerLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    paddingRight: 4,
  },
  title: {
    fontSize: 17,
    fontWeight: "800",
    letterSpacing: -0.2,
  },
  countText: {
    fontSize: 12.5,
    fontWeight: "600",
  },
  dismissBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  progressTrack: {
    height: 6,
    borderRadius: 999,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 999,
  },
  stepList: {
    gap: 6,
  },
  stepRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 14,
    borderWidth: 1,
  },
  stepRowPlain: {
    borderColor: "transparent",
  },
  checkCircleDone: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  checkCircleOpen: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  checkInnerDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  stepCopy: {
    flex: 1,
    gap: 1,
  },
  stepTitle: {
    fontSize: 14,
    fontWeight: "600",
  },
  stepTitleNext: {
    fontWeight: "700",
  },
  stepTitleDone: {
    textDecorationLine: "line-through",
    opacity: 0.72,
  },
  stepSub: {
    fontSize: 12,
  },
  stepSubDone: {
    opacity: 0.65,
  },
  celebrationWrap: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 22,
    paddingHorizontal: 12,
    gap: 8,
  },
  celebrationStage: {
    width: 180,
    height: 92,
    alignItems: "center",
    justifyContent: "center",
  },
  celebrationHalo: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  celebrationBadge: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: "center",
    justifyContent: "center",
  },
  celebrationTitle: {
    fontSize: 18,
    fontWeight: "800",
  },
  celebrationSub: {
    fontSize: 13,
    textAlign: "center",
  },
  pressed: {
    opacity: 0.75,
  },
});
