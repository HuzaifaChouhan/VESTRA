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
import { RADIUS } from "@/constants/radius";
import type { Outfit, WardrobeItem } from "@/constants/wardrobe";
import { useProfile } from "@/profile/ProfileProvider";
import { useTheme } from "@/theme/ThemeProvider";

const STORAGE_KEY_PREFIX = "vestra.getStartedDismissed.v1:";
const CARD_GAP = 22;
const CELEBRATION_MS = 1500;
const COLLAPSE_MS = 300;

type PersistedStatus = "open" | "completed" | "dismissed";
type CardPhase = "open" | "celebrating" | "collapsing" | "exited";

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
  { angleDeg: -125, dist: 102, size: 8, delay: 40, colorKey: "sage" },
  { angleDeg: -100, dist: 76, size: 6, delay: 20, colorKey: "lavender" },
  { angleDeg: -75, dist: 106, size: 8, delay: 50, colorKey: "sageDeep" },
  { angleDeg: -45, dist: 92, size: 7, delay: 15, colorKey: "primary" },
  { angleDeg: -20, dist: 82, size: 6, delay: 60, colorKey: "sage" },
  { angleDeg: 15, dist: 94, size: 7, delay: 30, colorKey: "sageDeep" },
  { angleDeg: 45, dist: 78, size: 6, delay: 45, colorKey: "lavender" },
  { angleDeg: 135, dist: 84, size: 7, delay: 25, colorKey: "sage" },
  { angleDeg: 162, dist: 92, size: 6, delay: 55, colorKey: "primary" },
  { angleDeg: -168, dist: 72, size: 6, delay: 35, colorKey: "sageDeep" },
  { angleDeg: 28, dist: 110, size: 8, delay: 10, colorKey: "primary" },
] as const;

function parseStoredStatus(raw: string | null): PersistedStatus {
  if (raw === "completed") return "completed";
  if (raw === "dismissed" || raw === "true") return "dismissed";
  return "open";
}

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
      sage: colors.accent,
      lavender: isDark ? "#C4A8FA" : "#8F67DF",
      sageDeep: colors.accentText,
    }),
    [colors.accent, colors.accentText, colors.primary, isDark]
  );

  const glowHex = colors.accent;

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
            {
              backgroundColor: colors.accentSoft,
              borderColor: colors.accent,
            },
            badgeStyle,
          ]}
        >
          <Ionicons name="checkmark" size={28} color={colors.accentText} />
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
 * flashes before data resolves, persists "completed" or "dismissed" per user id,
 * and celebrates briefly before collapsing smoothly when 5/5 steps complete.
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

  const userId = user?.id ?? null;
  const storageKey = userId ? `${STORAGE_KEY_PREFIX}${userId}` : null;

  const [storageLoaded, setStorageLoaded] = useState(false);
  const [storageStatus, setStorageStatus] = useState<PersistedStatus>("open");
  const [locationChecked, setLocationChecked] = useState(false);
  const [locationGranted, setLocationGranted] = useState(false);
  const [phase, setPhase] = useState<CardPhase>("open");
  const [celebrationHeight, setCelebrationHeight] = useState<number | null>(
    null
  );

  const sawIncompleteRef = useRef(false);
  const cardHeightRef = useRef<number | null>(null);
  const trackWidth = useSharedValue(0);
  const progressValue = useSharedValue(0);
  const isCollapsing = useSharedValue(0);
  const startHeight = useSharedValue(0);
  const collapseFactor = useSharedValue(1);

  const persistStatus = useCallback(
    (status: Exclude<PersistedStatus, "open">) => {
      if (!storageKey) return;
      void AsyncStorage.setItem(storageKey, status).catch(() => {});
    },
    [storageKey]
  );

  // Load and reset per-user status cleanly whenever the signed-in user changes.
  useEffect(() => {
    let cancelled = false;
    sawIncompleteRef.current = false;
    setStorageLoaded(false);
    setStorageStatus("open");
    setPhase("open");
    setCelebrationHeight(null);
    isCollapsing.value = 0;
    collapseFactor.value = 1;

    if (!storageKey) {
      return;
    }

    AsyncStorage.getItem(storageKey)
      .then((value) => {
        if (!cancelled) {
          setStorageStatus(parseStoredStatus(value));
          setStorageLoaded(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setStorageLoaded(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [collapseFactor, isCollapsing, storageKey]);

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
    Boolean(userId) &&
    !itemsLoading &&
    !outfitsLoading &&
    !profileLoading &&
    storageLoaded &&
    locationChecked;

  const beginCollapseExit = useCallback(
    (status: Exclude<PersistedStatus, "open">) => {
      persistStatus(status);
      setStorageStatus(status);
      startHeight.value = cardHeightRef.current ?? 320;
      isCollapsing.value = 1;
      setPhase("collapsing");
      collapseFactor.value = withTiming(
        0,
        { duration: COLLAPSE_MS, easing: Easing.out(Easing.cubic) },
        (finished) => {
          if (finished) {
            runOnJS(setPhase)("exited");
          }
        }
      );
    },
    [collapseFactor, isCollapsing, persistStatus, startHeight]
  );

  // Smoothly animate progress bar fill on any count update.
  useEffect(() => {
    if (!isHydrated) return;
    progressValue.value = withTiming(completedCount / totalCount, {
      duration: 420,
      easing: Easing.out(Easing.cubic),
    });
  }, [completedCount, isHydrated, progressValue, totalCount]);

  // Detect initial 5/5 vs transitioning to 5/5 while viewing the card.
  useEffect(() => {
    if (!isHydrated || phase !== "open" || storageStatus !== "open") return;

    if (!allComplete) {
      sawIncompleteRef.current = true;
      return;
    }

    // Persist "completed" immediately as soon as 5/5 is detected.
    persistStatus("completed");
    setStorageStatus("completed");

    if (!sawIncompleteRef.current) {
      // User already had all 5 steps complete on load: never show or flash.
      setPhase("exited");
      return;
    }

    setCelebrationHeight(cardHeightRef.current);
    setPhase("celebrating");
  }, [allComplete, isHydrated, persistStatus, phase, storageStatus]);

  // Dedicated effect for celebration hold so setPhase("celebrating") cannot cancel it.
  useEffect(() => {
    if (phase !== "celebrating") return;
    const timer = setTimeout(() => {
      beginCollapseExit("completed");
    }, CELEBRATION_MS);
    return () => clearTimeout(timer);
  }, [beginCollapseExit, phase]);

  // Safety timeout in case a native animation callback is skipped during collapse.
  useEffect(() => {
    if (phase !== "collapsing") return;
    const fallbackTimer = setTimeout(() => {
      setPhase("exited");
    }, COLLAPSE_MS + 100);
    return () => clearTimeout(fallbackTimer);
  }, [phase]);

  const handleDismiss = useCallback(() => {
    if (phase !== "open") return;
    beginCollapseExit("dismissed");
  }, [beginCollapseExit, phase]);

  const handleCardLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const h = event.nativeEvent.layout.height;
      if (h > 0 && isCollapsing.value === 0) {
        cardHeightRef.current = h;
      }
    },
    [isCollapsing]
  );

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

  if (phase === "exited") {
    return null;
  }
  if (phase === "open") {
    if (!isHydrated || storageStatus !== "open" || allComplete) {
      return null;
    }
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
            phase !== "open" && celebrationHeight
              ? { minHeight: celebrationHeight, justifyContent: "center" }
              : null,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          {phase === "celebrating" || phase === "collapsing" ? (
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
                    { backgroundColor: colors.accent },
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
                            {
                              backgroundColor: colors.accentSoft,
                              borderColor: colors.accent,
                            },
                          ]}
                        >
                          <Ionicons
                            name="checkmark"
                            size={13}
                            color={colors.accentText}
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
    borderRadius: RADIUS.sharp,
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
    borderRadius: RADIUS.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  progressTrack: {
    height: 6,
    borderRadius: RADIUS.pill,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: RADIUS.pill,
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
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
  },
  stepRowPlain: {
    borderColor: "transparent",
  },
  checkCircleDone: {
    width: 22,
    height: 22,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  checkCircleOpen: {
    width: 22,
    height: 22,
    borderRadius: RADIUS.pill,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  checkInnerDot: {
    width: 7,
    height: 7,
    borderRadius: RADIUS.pill,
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
    borderRadius: RADIUS.pill,
    borderWidth: 1.5,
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
