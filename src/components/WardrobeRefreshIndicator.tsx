import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useEffect, useState, type ComponentProps } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";

import { RADIUS } from "@/constants/radius";
import { useTheme } from "@/theme/ThemeProvider";

export const WARDROBE_REFRESH_ICONS = [
  "tshirt-crew-outline",
  "hanger",
  "shoe-sneaker",
  "hat-fedora",
  "bag-personal-outline",
  "sunglasses",
] as const satisfies readonly ComponentProps<typeof MaterialCommunityIcons>["name"][];

export const INDICATOR_HEIGHT = 64;
const ICON_SIZE = 32;
const ICON_CYCLE_MS = 180;

type WardrobeRefreshIndicatorProps = {
  isRefreshing: boolean;
  isPulling: boolean;
  isArmed: boolean;
  pullProgress: SharedValue<number>;
  accessibilityLabel?: string;
};

export function WardrobeRefreshIndicator({
  isRefreshing,
  isPulling,
  isArmed,
  pullProgress,
  accessibilityLabel = "Refreshing wardrobe",
}: WardrobeRefreshIndicatorProps) {
  const { colors } = useTheme();
  const [iconIndex, setIconIndex] = useState(0);
  const iconTransition = useSharedValue(1);
  const isRefreshingShared = useSharedValue(isRefreshing);

  useEffect(() => {
    isRefreshingShared.value = isRefreshing;
  }, [isRefreshing, isRefreshingShared]);

  // Cycle through wardrobe icons sequentially while refreshing; clean up immediately on stop/unmount.
  useEffect(() => {
    if (!isRefreshing) {
      setIconIndex(0);
      return;
    }

    setIconIndex(0);
    const interval = setInterval(() => {
      setIconIndex((prev) => (prev + 1) % WARDROBE_REFRESH_ICONS.length);
    }, ICON_CYCLE_MS);

    return () => {
      clearInterval(interval);
    };
  }, [isRefreshing]);

  // Subtle snappy scale/opacity swap whenever the active icon advances.
  useEffect(() => {
    if (!isRefreshing) {
      iconTransition.value = 1;
      return;
    }

    iconTransition.value = 0;
    iconTransition.value = withTiming(1, {
      duration: 140,
      easing: Easing.out(Easing.cubic),
    });
  }, [iconIndex, isRefreshing, iconTransition]);

  const slotAnimatedStyle = useAnimatedStyle(() => ({
    height: Math.max(0, pullProgress.value) * INDICATOR_HEIGHT,
  }));

  const iconAnimatedStyle = useAnimatedStyle(() => {
    if (isRefreshingShared.value) {
      return {
        opacity: interpolate(
          iconTransition.value,
          [0, 1],
          [0.55, 1],
          Extrapolation.CLAMP
        ),
        transform: [
          {
            scale: interpolate(
              iconTransition.value,
              [0, 1],
              [0.84, 1],
              Extrapolation.CLAMP
            ),
          },
        ],
      };
    }

    return {
      opacity: interpolate(
        pullProgress.value,
        [0, 1],
        [0, 1],
        Extrapolation.CLAMP
      ),
      transform: [
        {
          scale: interpolate(
            pullProgress.value,
            [0, 1, 2],
            [0.65, 1, 1.08],
            Extrapolation.CLAMP
          ),
        },
      ],
    };
  });

  const activeIcon = WARDROBE_REFRESH_ICONS[iconIndex];
  const isVisible = isRefreshing || isPulling;

  return (
    <Animated.View
      accessible={isVisible}
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ busy: isRefreshing }}
      style={[styles.slot, slotAnimatedStyle]}
    >
      {isVisible && (
        <View style={styles.inner}>
          <Animated.View style={[styles.iconWrap, iconAnimatedStyle]}>
            <MaterialCommunityIcons
              name={activeIcon}
              size={ICON_SIZE}
              color={isRefreshing || isArmed ? colors.primary : colors.textMuted}
            />
          </Animated.View>
        </View>
      )}
    </Animated.View>
  );
}

/** Compact inline banner shown below the refresh slot when a pull-to-refresh fails. */
export function RefreshErrorBanner({
  message,
  onDismiss,
}: {
  message: string | null;
  onDismiss?: () => void;
}) {
  const { colors } = useTheme();
  if (!message) return null;

  return (
    <Pressable
      onPress={onDismiss}
      accessibilityRole="alert"
      style={[
        styles.errorBanner,
        {
          backgroundColor: colors.surface,
          borderColor: colors.danger,
        },
      ]}
    >
      <Ionicons name="alert-circle-outline" size={16} color={colors.danger} />
      <Text style={[styles.errorText, { color: colors.text }]} numberOfLines={2}>
        {message}
      </Text>
      {onDismiss ? (
        <Ionicons name="close" size={15} color={colors.textMuted} />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  slot: {
    overflow: "hidden",
    justifyContent: "center",
    alignItems: "center",
  },
  inner: {
    height: INDICATOR_HEIGHT,
    alignItems: "center",
    justifyContent: "center",
  },
  iconWrap: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginHorizontal: 16,
    marginTop: 4,
    marginBottom: 4,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    fontWeight: "600",
  },
});
