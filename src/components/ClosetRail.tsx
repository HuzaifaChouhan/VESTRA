import { useCallback, useEffect, useRef } from "react";
import {
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
} from "react-native";
import {
  GestureDetector,
  usePanGesture,
  useTapGesture,
} from "react-native-gesture-handler";
import Animated, {
  Easing,
  Extrapolation,
  cancelAnimation,
  interpolate,
  interpolateColor,
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";

import {
  CLOSET_RAIL_CATEGORIES,
  getClosetRailImage,
  getClosetRailImageTransform,
  getClosetRailLabel,
  type ClosetRailCategory,
} from "@/constants/closetRail";
import { RADIUS } from "@/constants/radius";
import { useTheme } from "@/theme/ThemeProvider";

export const CLOSET_EXPANDED_HEIGHT = 196;
export const CLOSET_SLIM_HEIGHT = 68;
export const CLOSET_COLLAPSE_DELTA =
  CLOSET_EXPANDED_HEIGHT - CLOSET_SLIM_HEIGHT;

const ITEM_STEP = 148;
const ITEM_BOX_WIDTH = 166;
const SLAT_COUNT = 30;
const SLAT_SPACING = 62;
const BRACKET_COUNT = 14;
const BRACKET_SPACING = 156;
const MAX_PENDULUM_DEG = 14;
const NEIGHBOR_STAGGER_MS = 40;

const RAIL_SNAP_SPRING = { damping: 22, stiffness: 165, mass: 1 };
const PENDULUM_SPRING = { damping: 5.4, stiffness: 68, mass: 1 };

const GLOW_RINGS_DARK = [
  { size: 204, opacity: 0.025 },
  { size: 172, opacity: 0.04 },
  { size: 142, opacity: 0.055 },
  { size: 114, opacity: 0.075 },
  { size: 88, opacity: 0.09 },
  { size: 64, opacity: 0.1 },
  { size: 42, opacity: 0.1 },
] as const;

const GLOW_RINGS_LIGHT = [
  { size: 204, opacity: 0.018 },
  { size: 172, opacity: 0.026 },
  { size: 142, opacity: 0.036 },
  { size: 114, opacity: 0.048 },
  { size: 88, opacity: 0.058 },
  { size: 64, opacity: 0.065 },
  { size: 42, opacity: 0.065 },
] as const;

type SwingPayload = {
  seq: number;
  velocityDeg: number;
  originIndex: number;
};

type ClosetRailProps = {
  selectedCategory: ClosetRailCategory;
  onSelectCategory: (category: ClosetRailCategory) => void;
  scrollY: SharedValue<number>;
  canCollapse: SharedValue<boolean>;
};

type RailItemProps = {
  category: ClosetRailCategory;
  index: number;
  isSelected: boolean;
  railWidth: SharedValue<number>;
  railPosition: SharedValue<number>;
  collapseProgress: SharedValue<number>;
  isDragging: SharedValue<boolean>;
  dragLean: SharedValue<number>;
  swingEvent: SharedValue<SwingPayload>;
  onTapWorklet: (index: number) => void;
};

function ClosetRailItem({
  category,
  index,
  isSelected,
  railWidth,
  railPosition,
  collapseProgress,
  isDragging,
  dragLean,
  swingEvent,
  onTapWorklet,
}: RailItemProps) {
  const { colors, isDark } = useTheme();
  const { scale: imageScale, offsetYRatio: imageOffsetYRatio } =
    getClosetRailImageTransform(category);
  const imageSource = getClosetRailImage(category);
  const pendulumAngle = useSharedValue(0);

  // Live lean while dragging (smoothed EMA velocity so there is no jitter)
  useAnimatedReaction(
    () => ({ active: isDragging.value, lean: dragLean.value }),
    ({ active, lean }) => {
      if (!active) return;
      const distance = index - railPosition.value;
      const attenuation = 1 - Math.min(0.42, Math.abs(distance) * 0.13);
      pendulumAngle.value = lean * attenuation;
    }
  );

  // Continuous damped pendulum swing on release or tap, staggered ~40ms per neighbor
  useAnimatedReaction(
    () => swingEvent.value.seq,
    (seq, prevSeq) => {
      if (seq === 0 || seq === prevSeq) return;
      const { velocityDeg, originIndex } = swingEvent.value;
      const dist = Math.abs(index - originIndex);
      const delayMs = dist * NEIGHBOR_STAGGER_MS;
      const attenuatedVel = velocityDeg * Math.pow(0.74, dist);

      cancelAnimation(pendulumAngle);
      pendulumAngle.value = withDelay(
        delayMs,
        withSpring(0, {
          ...PENDULUM_SPRING,
          velocity: attenuatedVel,
        })
      );
    }
  );

  const itemTap = useTapGesture({
    maxDistance: 10,
    onActivate: () => {
      "worklet";
      onTapWorklet(index);
    },
  });

  const slotStyle = useAnimatedStyle(() => {
    const baseLeft = (railWidth.value - ITEM_BOX_WIDTH) / 2 + index * ITEM_STEP;
    const distance = index - railPosition.value;
    const absDistance = Math.abs(distance);
    const collapse = collapseProgress.value;

    const tiltY =
      interpolate(
        distance,
        [-2, -1, 0, 1, 2],
        [28, 19, 0, -19, -28],
        Extrapolation.CLAMP
      ) *
      (1 - collapse);

    const expandedScale = interpolate(
      absDistance,
      [0, 0.9, 1.8],
      [1.08, 0.74, 0.62],
      Extrapolation.CLAMP
    );
    const slimScale = interpolate(
      absDistance,
      [0, 1, 2],
      [1.04, 0.86, 0.76],
      Extrapolation.CLAMP
    );
    const scale = interpolate(
      collapse,
      [0, 1],
      [expandedScale, slimScale],
      Extrapolation.CLAMP
    );

    // Keep the top hook pinned near the brass rail regardless of scale
    const slotHalfHeight = interpolate(
      collapse,
      [0, 1],
      [76, 26],
      Extrapolation.CLAMP
    );
    const keepHookPinnedY = -(1 - scale) * slotHalfHeight;

    const opacity = interpolate(
      absDistance,
      [0, 0.85, 1.9],
      [1, 0.6, 0.34],
      Extrapolation.CLAMP
    );

    const topOffset = interpolate(collapse, [0, 1], [6, 5], Extrapolation.CLAMP);

    return {
      left: baseLeft,
      top: topOffset,
      opacity,
      zIndex: absDistance < 0.5 ? 10 : absDistance < 1.25 ? 4 : 1,
      transform: [
        { translateY: keepHookPinnedY },
        { perspective: 780 },
        { rotateY: `${tiltY}deg` },
        { scale },
      ],
    };
  });

  const pendulumStyle = useAnimatedStyle(() => {
    const collapse = collapseProgress.value;
    const angle = pendulumAngle.value * (1 - collapse * 0.65);
    const pivot = interpolate(collapse, [0, 1], [70, 14], Extrapolation.CLAMP);

    return {
      transform: [
        { translateY: -pivot },
        { rotateZ: `${angle}deg` },
        { translateY: pivot },
      ],
    };
  });

  const hookStyle = useAnimatedStyle(() => {
    const collapse = collapseProgress.value;
    return {
      height: interpolate(collapse, [0, 1], [14, 7], Extrapolation.CLAMP),
      opacity: interpolate(collapse, [0, 0.85], [1, 0.55], Extrapolation.CLAMP),
    };
  });

  const garmentWrapStyle = useAnimatedStyle(() => {
    const collapse = collapseProgress.value;
    return {
      width: interpolate(collapse, [0, 1], [146, 32], Extrapolation.CLAMP),
      height: interpolate(collapse, [0, 1], [164, 36], Extrapolation.CLAMP),
      marginTop: interpolate(collapse, [0, 1], [-12, -2], Extrapolation.CLAMP),
    };
  });

  const garmentImageStyle = useAnimatedStyle(() => {
    const boxHeight = interpolate(
      collapseProgress.value,
      [0, 1],
      [164, 36],
      Extrapolation.CLAMP
    );
    return {
      transform: [
        { translateY: boxHeight * imageOffsetYRatio },
        { scale: imageScale },
      ],
    };
  });

  const wallShadowStyle = useAnimatedStyle(() => {
    const collapse = collapseProgress.value;
    const distance = index - railPosition.value;
    const absDistance = Math.abs(distance);
    const angle = pendulumAngle.value * (1 - collapse * 0.65);

    // Opposite/angled cast shadow sliding across the back closet wall as it swings
    const shiftX =
      interpolate(distance, [-2, 0, 2], [-10, 4, 14], Extrapolation.CLAMP) -
      angle * 1.45;
    const shiftY = Math.abs(angle) * 0.25;
    const opacity =
      interpolate(absDistance, [0, 1.5], [1, 0.42], Extrapolation.CLAMP) *
      (1 - collapse * 0.85);

    return {
      opacity,
      transform: [
        { translateX: shiftX },
        { translateY: shiftY },
        { rotateZ: `${angle * 0.45}deg` },
      ],
    };
  });

  const glowStyle = useAnimatedStyle(() => {
    const absDistance = Math.abs(index - railPosition.value);
    const collapse = collapseProgress.value;
    const focus = interpolate(
      absDistance,
      [0, 0.68],
      [1, 0],
      Extrapolation.CLAMP
    );
    return {
      top: interpolate(collapse, [0, 1], [-18, -80], Extrapolation.CLAMP),
      opacity: focus * (1 - collapse * 0.4),
      transform: [
        {
          scale: interpolate(
            collapse,
            [0, 1],
            [0.92 + focus * 0.08, 0.34],
            Extrapolation.CLAMP
          ),
        },
      ],
    };
  });

  const labelWrapStyle = useAnimatedStyle(() => {
    const collapse = collapseProgress.value;
    return {
      marginTop: interpolate(collapse, [0, 1], [-22, 1], Extrapolation.CLAMP),
    };
  });

  const labelActiveBgStyle = useAnimatedStyle(() => {
    const absDistance = Math.abs(index - railPosition.value);
    return {
      opacity: interpolate(absDistance, [0, 0.55], [1, 0], Extrapolation.CLAMP),
    };
  });

  const labelTextStyle = useAnimatedStyle(() => {
    const absDistance = Math.abs(index - railPosition.value);
    const focus = interpolate(
      absDistance,
      [0, 0.55],
      [1, 0],
      Extrapolation.CLAMP
    );
    return {
      color: interpolateColor(focus, [0, 1], [colors.textMuted, colors.primary]),
      transform: [{ scale: 1 + focus * 0.06 }],
    };
  });

  const glowRings = isDark ? GLOW_RINGS_DARK : GLOW_RINGS_LIGHT;
  const glowHex = isDark ? "#A074F5" : "#6D3BC9";
  const wallShadowOuterColor = isDark
    ? "rgba(0, 0, 0, 0.16)"
    : "rgba(92, 66, 34, 0.07)";
  const wallShadowMidColor = isDark
    ? "rgba(0, 0, 0, 0.22)"
    : "rgba(92, 66, 34, 0.10)";
  const wallShadowCoreColor = isDark
    ? "rgba(0, 0, 0, 0.26)"
    : "rgba(92, 66, 34, 0.12)";
  const activePillBorder = isDark
    ? "rgba(160, 116, 245, 0.32)"
    : "rgba(109, 59, 201, 0.22)";

  return (
    <GestureDetector gesture={itemTap}>
      <Animated.View
        accessible
        accessibilityRole="tab"
        accessibilityState={{ selected: isSelected }}
        accessibilityLabel={`${getClosetRailLabel(category)} category`}
        style={[styles.itemSlot, slotStyle]}
      >
        {/* Hook gripping the brass rail */}
        <Animated.View style={[styles.hook, hookStyle]} />

        {/* Soft layered wall shadow behind the swinging item (parallel to back wall) */}
        <Animated.View
          pointerEvents="none"
          style={[styles.wallShadowWrap, wallShadowStyle]}
        >
          <View
            style={[
              styles.wallShadowOuter,
              { backgroundColor: wallShadowOuterColor },
            ]}
          />
          <View
            style={[
              styles.wallShadowMid,
              { backgroundColor: wallShadowMidColor },
            ]}
          />
          <View
            style={[
              styles.wallShadowCore,
              { backgroundColor: wallShadowCoreColor },
            ]}
          />
        </Animated.View>

        {/* Smooth feathered radial purple glow (7 concentric circles, zero hard edge) */}
        <Animated.View
          pointerEvents="none"
          style={[styles.radialGlowContainer, glowStyle]}
        >
          {glowRings.map((ring) => (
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

        {/* Pendulum wrapper pivoting around the hook */}
        <Animated.View style={[styles.pendulumBody, pendulumStyle]}>
          <Animated.View style={[styles.garmentBox, garmentWrapStyle]}>
            <Animated.Image
              source={imageSource}
              style={[styles.garmentImage, garmentImageStyle]}
              resizeMode="contain"
            />
          </Animated.View>
        </Animated.View>

        <Animated.View style={[styles.labelPill, labelWrapStyle]}>
          <Animated.View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              styles.labelActiveBg,
              {
                backgroundColor: colors.glassActive,
                borderColor: activePillBorder,
              },
              labelActiveBgStyle,
            ]}
          />
          <Animated.Text style={[styles.labelText, labelTextStyle]} numberOfLines={1}>
            {getClosetRailLabel(category)}
          </Animated.Text>
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  );
}

/**
 * Interactive 3D closet rail category selector with layered niche depth,
 * feathered radial glow, damped UI-thread pendulum physics, and scroll collapse.
 */
export function ClosetRail({
  selectedCategory,
  onSelectCategory,
  scrollY,
  canCollapse,
}: ClosetRailProps) {
  const { isDark } = useTheme();
  const { width: windowWidth } = useWindowDimensions();

  const initialWidth = Math.max(240, windowWidth - 32);
  const railWidth = useSharedValue(initialWidth);

  const initialIndex = Math.max(
    0,
    CLOSET_RAIL_CATEGORIES.indexOf(selectedCategory)
  );
  const targetIndexSV = useSharedValue(initialIndex);
  const railTranslateX = useSharedValue(-initialIndex * ITEM_STEP);
  const panStartX = useSharedValue(-initialIndex * ITEM_STEP);

  const isDragging = useSharedValue(false);
  const smoothedVx = useSharedValue(0);
  const dragLean = useSharedValue(0);
  const swingEvent = useSharedValue<SwingPayload>({
    seq: 0,
    velocityDeg: 0,
    originIndex: initialIndex,
  });

  const itemCount = CLOSET_RAIL_CATEGORIES.length;
  const minTranslateX = -(itemCount - 1) * ITEM_STEP;

  const collapseProgress = useSharedValue(0);

  useAnimatedReaction(
    () => ({ y: scrollY.value, allowed: canCollapse.value }),
    ({ y, allowed }) => {
      if (y <= 4) {
        collapseProgress.value = withTiming(0, {
          duration: 220,
          easing: Easing.out(Easing.cubic),
        });
      } else if (allowed && y > 28) {
        collapseProgress.value = withTiming(1, {
          duration: 220,
          easing: Easing.out(Easing.cubic),
        });
      }
    }
  );

  const railPosition = useDerivedValue(() => -railTranslateX.value / ITEM_STEP);

  // Sync only when selectedCategory changes externally, without disturbing active UI springs
  useEffect(() => {
    const idx = CLOSET_RAIL_CATEGORIES.indexOf(selectedCategory);
    if (idx < 0) return;
    if (idx !== targetIndexSV.value) {
      targetIndexSV.value = idx;
      railTranslateX.value = withSpring(-idx * ITEM_STEP, RAIL_SNAP_SPRING);
    }
  }, [railTranslateX, selectedCategory, targetIndexSV]);

  const handleLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const nextWidth = event.nativeEvent.layout.width;
      if (nextWidth > 0 && Math.abs(nextWidth - railWidth.value) > 1) {
        railWidth.value = nextWidth;
      }
    },
    [railWidth]
  );

  const selectedCategoryRef = useRef(selectedCategory);
  selectedCategoryRef.current = selectedCategory;

  const commitSelection = useCallback(
    (index: number) => {
      const next = CLOSET_RAIL_CATEGORIES[index];
      if (next && next !== selectedCategoryRef.current) {
        onSelectCategory(next);
      }
    },
    [onSelectCategory]
  );

  const handleTapWorklet = useCallback(
    (index: number) => {
      "worklet";
      const prevIndex = targetIndexSV.value;
      const direction = index > prevIndex ? -1 : index < prevIndex ? 1 : -1;
      const isSameItem = index === prevIndex;

      targetIndexSV.value = index;
      isDragging.value = false;
      railTranslateX.value = withSpring(-index * ITEM_STEP, RAIL_SNAP_SPRING);

      swingEvent.value = {
        seq: swingEvent.value.seq + 1,
        velocityDeg: isSameItem ? direction * 52 : direction * 138,
        originIndex: index,
      };

      runOnJS(commitSelection)(index);
    },
    [commitSelection, isDragging, railTranslateX, swingEvent, targetIndexSV]
  );

  const railPan = usePanGesture({
    activeOffsetX: [-10, 10],
    failOffsetY: [-10, 10],
    onActivate: () => {
      "worklet";
      cancelAnimation(railTranslateX);
      panStartX.value = railTranslateX.value;
      smoothedVx.value = 0;
      dragLean.value = 0;
      isDragging.value = true;
    },
    onUpdate: (event) => {
      "worklet";
      // Low-pass EMA filter to eliminate velocity spikes and micro-jitter
      smoothedVx.value = smoothedVx.value * 0.72 + event.velocityX * 0.28;

      const raw = panStartX.value + event.translationX;
      let clamped = raw;
      if (raw > 0) {
        clamped = raw * 0.35;
      } else if (raw < minTranslateX) {
        clamped = minTranslateX + (raw - minTranslateX) * 0.35;
      }
      railTranslateX.value = clamped;

      // Soft-saturated lean capped smoothly at +-MAX_PENDULUM_DEG (14 deg)
      const normV = -smoothedVx.value / 1200;
      const targetLean = MAX_PENDULUM_DEG * (normV / (1 + Math.abs(normV)));
      dragLean.value = dragLean.value * 0.72 + targetLean * 0.28;
    },
    onFinalize: () => {
      "worklet";
      isDragging.value = false;
      const vx = smoothedVx.value;
      smoothedVx.value = 0;
      dragLean.value = 0;

      const projected = railTranslateX.value + vx * 0.14;
      const rawIndex = Math.round(-projected / ITEM_STEP);
      const targetIndex = Math.max(0, Math.min(itemCount - 1, rawIndex));
      const targetX = -targetIndex * ITEM_STEP;

      targetIndexSV.value = targetIndex;
      railTranslateX.value = withSpring(targetX, {
        ...RAIL_SNAP_SPRING,
        velocity: vx,
      });

      // Map smoothed velocity cleanly to initial angular velocity (max ~175 deg/s => ~14 deg peak)
      const normImpulse = -vx / 1100;
      const clampedDegTarget =
        MAX_PENDULUM_DEG * (normImpulse / (1 + Math.abs(normImpulse)));
      const velocityDeg = Math.max(
        -175,
        Math.min(175, clampedDegTarget * 12.5)
      );

      swingEvent.value = {
        seq: swingEvent.value.seq + 1,
        velocityDeg,
        originIndex: targetIndex,
      };

      runOnJS(commitSelection)(targetIndex);
    },
  });

  const nicheStyle = useAnimatedStyle(() => ({
    height: interpolate(
      collapseProgress.value,
      [0, 1],
      [CLOSET_EXPANDED_HEIGHT, CLOSET_SLIM_HEIGHT],
      Extrapolation.CLAMP
    ),
    borderRadius: RADIUS.sharp,
  }));

  const wallParallaxStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: railTranslateX.value * 0.32 }],
    opacity: interpolate(
      collapseProgress.value,
      [0, 1],
      [1, 0.35],
      Extrapolation.CLAMP
    ),
  }));

  const spotlightStyle = useAnimatedStyle(() => ({
    opacity: interpolate(
      collapseProgress.value,
      [0, 1],
      [1, 0.25],
      Extrapolation.CLAMP
    ),
    transform: [
      {
        scaleY: interpolate(
          collapseProgress.value,
          [0, 1],
          [1, 0.45],
          Extrapolation.CLAMP
        ),
      },
    ],
  }));

  const shelfStyle = useAnimatedStyle(() => ({
    opacity: interpolate(
      collapseProgress.value,
      [0, 0.6],
      [1, 0],
      Extrapolation.CLAMP
    ),
    height: interpolate(
      collapseProgress.value,
      [0, 1],
      [22, 0],
      Extrapolation.CLAMP
    ),
  }));

  const railBarStyle = useAnimatedStyle(() => ({
    top: interpolate(
      collapseProgress.value,
      [0, 1],
      [12, 6],
      Extrapolation.CLAMP
    ),
  }));

  const bracketParallaxStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: railTranslateX.value * 0.65 }],
  }));

  const trackStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: railTranslateX.value }],
  }));

  const nicheBg = isDark ? "#19151C" : "#EFE6D5";
  const nicheBorder = isDark ? "#332B39" : "#D6C7AF";

  const panelGrooveColor = isDark
    ? "rgba(0, 0, 0, 0.30)"
    : "rgba(116, 86, 48, 0.11)";
  const panelEdgeHighlight = isDark
    ? "rgba(255, 248, 238, 0.035)"
    : "rgba(255, 253, 248, 0.48)";

  const spotlightHex = isDark ? "#F5E9D6" : "#FFFDF8";
  const spotlightRings = isDark
    ? [
        { width: 280, height: 150, opacity: 0.025 },
        { width: 220, height: 118, opacity: 0.035 },
        { width: 164, height: 88, opacity: 0.045 },
      ]
    : [
        { width: 280, height: 150, opacity: 0.24 },
        { width: 220, height: 118, opacity: 0.26 },
        { width: 164, height: 88, opacity: 0.28 },
      ];

  const topVignetteGradient = isDark
    ? "linear-gradient(to bottom, rgba(7, 5, 10, 0.56) 0%, rgba(7, 5, 10, 0.18) 55%, rgba(7, 5, 10, 0) 100%)"
    : "linear-gradient(to bottom, rgba(114, 84, 46, 0.20) 0%, rgba(114, 84, 46, 0.06) 55%, rgba(114, 84, 46, 0) 100%)";
  const leftVignetteGradient = isDark
    ? "linear-gradient(to right, rgba(7, 5, 10, 0.62) 0%, rgba(7, 5, 10, 0.24) 48%, rgba(7, 5, 10, 0) 100%)"
    : "linear-gradient(to right, rgba(114, 84, 46, 0.22) 0%, rgba(114, 84, 46, 0.08) 48%, rgba(114, 84, 46, 0) 100%)";
  const rightVignetteGradient = isDark
    ? "linear-gradient(to left, rgba(7, 5, 10, 0.62) 0%, rgba(7, 5, 10, 0.24) 48%, rgba(7, 5, 10, 0) 100%)"
    : "linear-gradient(to left, rgba(114, 84, 46, 0.22) 0%, rgba(114, 84, 46, 0.08) 48%, rgba(114, 84, 46, 0) 100%)";

  const shelfGradient = isDark
    ? "linear-gradient(to bottom, rgba(6, 4, 9, 0.36) 0%, rgba(36, 30, 42, 0.72) 45%, rgba(28, 23, 33, 0.88) 100%)"
    : "linear-gradient(to bottom, rgba(138, 106, 66, 0.15) 0%, rgba(226, 211, 186, 0.82) 45%, rgba(214, 196, 166, 0.92) 100%)";
  const shelfCreaseColor = isDark
    ? "rgba(255, 248, 238, 0.055)"
    : "rgba(116, 86, 48, 0.16)";
  const shelfLipColor = isDark
    ? "rgba(255, 255, 255, 0.04)"
    : "rgba(255, 252, 245, 0.65)";

  return (
    <GestureDetector gesture={railPan}>
      <Animated.View
        onLayout={handleLayout}
        style={[
          styles.niche,
          { backgroundColor: nicheBg, borderColor: nicheBorder },
          nicheStyle,
        ]}
      >
        {/* Subtle vertical wood-panel lines (0.32x parallax) */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.wallSlatsLayer,
            { left: -400 },
            wallParallaxStyle,
          ]}
        >
          {Array.from({ length: SLAT_COUNT }).map((_, i) => (
            <View
              key={i}
              style={[styles.wallPanelLine, { left: i * SLAT_SPACING }]}
            >
              <View
                style={[styles.panelGroove, { backgroundColor: panelGrooveColor }]}
              />
              <View
                style={[
                  styles.panelEdge,
                  { backgroundColor: panelEdgeHighlight },
                ]}
              />
            </View>
          ))}
        </Animated.View>

        {/* Soft multi-layered overhead closet spotlight */}
        <Animated.View
          pointerEvents="none"
          style={[styles.spotlightWrap, spotlightStyle]}
        >
          {spotlightRings.map((ring) => (
            <View
              key={ring.width}
              style={{
                position: "absolute",
                width: ring.width,
                height: ring.height,
                borderRadius: ring.width / 2,
                backgroundColor: spotlightHex,
                opacity: ring.opacity,
              }}
            />
          ))}
        </Animated.View>

        {/* Faint shelf / floor at the bottom for grounded cabinet depth */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.shelfFloor,
            { backgroundImage: shelfGradient },
            shelfStyle,
          ]}
        >
          <View
            style={[styles.shelfCrease, { backgroundColor: shelfCreaseColor }]}
          />
          <View style={[styles.shelfLip, { backgroundColor: shelfLipColor }]} />
        </Animated.View>

        {/* Brass rail across the top + mounting collars (0.65x parallax) */}
        <Animated.View
          pointerEvents="none"
          style={[styles.railBar, railBarStyle]}
        >
          <View style={styles.railHighlight} />
          <View style={styles.railCore} />
          <View style={styles.railShadow} />

          <Animated.View
            style={[styles.bracketsLayer, { left: -300 }, bracketParallaxStyle]}
          >
            {Array.from({ length: BRACKET_COUNT }).map((_, i) => (
              <View
                key={i}
                style={[styles.railBracket, { left: i * BRACKET_SPACING }]}
              />
            ))}
          </Animated.View>
        </Animated.View>

        {/* Foreground hanging items track (1.0x) */}
        <Animated.View style={[styles.track, trackStyle]}>
          {CLOSET_RAIL_CATEGORIES.map((category, index) => (
            <ClosetRailItem
              key={category}
              category={category}
              index={index}
              isSelected={category === selectedCategory}
              railWidth={railWidth}
              railPosition={railPosition}
              collapseProgress={collapseProgress}
              isDragging={isDragging}
              dragLean={dragLean}
              swingEvent={swingEvent}
              onTapWorklet={handleTapWorklet}
            />
          ))}
        </Animated.View>

        {/* Smooth directional edge vignettes (top, left, right) */}
        <View
          pointerEvents="none"
          style={[styles.topVignette, { backgroundImage: topVignetteGradient }]}
        />
        <View
          pointerEvents="none"
          style={[styles.leftVignette, { backgroundImage: leftVignetteGradient }]}
        />
        <View
          pointerEvents="none"
          style={[
            styles.rightVignette,
            { backgroundImage: rightVignetteGradient },
          ]}
        />
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  niche: {
    marginHorizontal: 16,
    borderWidth: 1,
    overflow: "hidden",
    position: "relative",
  },
  wallSlatsLayer: {
    position: "absolute",
    top: 0,
    bottom: 0,
    width: SLAT_COUNT * SLAT_SPACING,
  },
  wallPanelLine: {
    position: "absolute",
    top: 0,
    bottom: 0,
    flexDirection: "row",
  },
  panelGroove: {
    width: 1,
    height: "100%",
  },
  panelEdge: {
    width: 1,
    height: "100%",
  },
  spotlightWrap: {
    position: "absolute",
    top: -42,
    left: 0,
    right: 0,
    alignItems: "center",
  },
  shelfFloor: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: "space-between",
    zIndex: 1,
  },
  shelfCrease: {
    height: 1,
    width: "100%",
  },
  shelfLip: {
    height: 1,
    width: "100%",
    marginBottom: 1,
  },
  railBar: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 7,
    justifyContent: "center",
    zIndex: 2,
  },
  railHighlight: {
    height: 2,
    backgroundColor: "#F3D992",
  },
  railCore: {
    height: 3,
    backgroundColor: "#C59A45",
  },
  railShadow: {
    height: 2,
    backgroundColor: "#7F5D1D",
  },
  bracketsLayer: {
    position: "absolute",
    top: -3,
    bottom: -3,
    width: BRACKET_COUNT * BRACKET_SPACING,
  },
  railBracket: {
    position: "absolute",
    top: 0,
    bottom: 0,
    width: 7,
    borderRadius: RADIUS.sharp,
    backgroundColor: "#9D762B",
    borderWidth: 1,
    borderColor: "#E8CB7D",
  },
  track: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 5,
    overflow: "visible",
  },
  itemSlot: {
    position: "absolute",
    width: ITEM_BOX_WIDTH,
    alignItems: "center",
    overflow: "visible",
  },
  hook: {
    width: 14,
    borderTopWidth: 2.5,
    borderLeftWidth: 2.5,
    borderRightWidth: 2.5,
    borderColor: "#D6AF60",
    borderTopLeftRadius: 7,
    borderTopRightRadius: 7,
    marginBottom: -2,
    zIndex: 3,
  },
  wallShadowWrap: {
    position: "absolute",
    top: 24,
    width: 112,
    height: 118,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 0,
  },
  wallShadowOuter: {
    position: "absolute",
    width: 112,
    height: 118,
    borderRadius: 42,
  },
  wallShadowMid: {
    position: "absolute",
    width: 88,
    height: 98,
    borderRadius: 34,
  },
  wallShadowCore: {
    position: "absolute",
    width: 64,
    height: 78,
    borderRadius: 26,
  },
  radialGlowContainer: {
    position: "absolute",
    top: -18,
    width: 204,
    height: 204,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1,
  },
  pendulumBody: {
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2,
  },
  garmentBox: {
    alignItems: "center",
    justifyContent: "center",
  },
  garmentImage: {
    width: "100%",
    height: "100%",
  },
  labelPill: {
    paddingHorizontal: 10,
    paddingVertical: 2.5,
    borderRadius: RADIUS.pill,
    maxWidth: ITEM_BOX_WIDTH - 16,
    overflow: "hidden",
    zIndex: 4,
  },
  labelActiveBg: {
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  labelText: {
    fontSize: 11.5,
    fontWeight: "700",
    textAlign: "center",
  },
  topVignette: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 36,
    zIndex: 8,
  },
  leftVignette: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    width: 58,
    zIndex: 8,
  },
  rightVignette: {
    position: "absolute",
    top: 0,
    bottom: 0,
    right: 0,
    width: 58,
    zIndex: 8,
  },
});
