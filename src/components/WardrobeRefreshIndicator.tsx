import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useEffect, useRef, useState, type ComponentProps } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";

import { useTheme } from "@/theme/ThemeProvider";

export const WARDROBE_REFRESH_ICONS = [
  "tshirt-crew-outline",
  "hanger",
  "shoe-sneaker",
  "hat-fedora",
  "bag-personal-outline",
  "sunglasses",
] as const satisfies readonly ComponentProps<typeof MaterialCommunityIcons>["name"][];

const INDICATOR_HEIGHT = 64;
const ICON_SIZE = 32;
const ICON_CYCLE_MS = 180;

type WardrobeRefreshIndicatorProps = {
  isRefreshing: boolean;
  isPulling: boolean;
  isArmed: boolean;
  pullProgress: Animated.Value;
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
  const iconTransition = useRef(new Animated.Value(1)).current;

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
      iconTransition.setValue(1);
      return;
    }

    iconTransition.setValue(0);
    Animated.timing(iconTransition, {
      toValue: 1,
      duration: 140,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [iconIndex, isRefreshing, iconTransition]);

  const containerHeight = pullProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, INDICATOR_HEIGHT],
    extrapolateLeft: "clamp",
  });

  const activeIcon = WARDROBE_REFRESH_ICONS[iconIndex];
  const isVisible = isRefreshing || isPulling;

  const iconScale = isRefreshing
    ? iconTransition.interpolate({
        inputRange: [0, 1],
        outputRange: [0.84, 1],
      })
    : pullProgress.interpolate({
        inputRange: [0, 1, 2],
        outputRange: [0.65, 1, 1.08],
        extrapolate: "clamp",
      });

  const iconOpacity = isRefreshing
    ? iconTransition.interpolate({
        inputRange: [0, 1],
        outputRange: [0.55, 1],
      })
    : pullProgress.interpolate({
        inputRange: [0, 1],
        outputRange: [0, 1],
        extrapolate: "clamp",
      });

  return (
    <Animated.View
      accessible={isVisible}
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ busy: isRefreshing }}
      style={[
        styles.slot,
        {
          height: containerHeight,
        },
      ]}
    >
      {isVisible && (
        <View style={styles.inner}>
          <Animated.View
            style={[
              styles.iconWrap,
              {
                opacity: iconOpacity,
                transform: [{ scale: iconScale }],
              },
            ]}
          >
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
});
