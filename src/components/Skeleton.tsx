import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  StyleSheet,
  View,
  type ImageResizeMode,
  type ImageStyle,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from "react-native";

import { RADIUS } from "@/constants/radius";
import { useTheme } from "@/theme/ThemeProvider";

const SHIMMER_DURATION_MS = 1400;
const SHIMMER_BAND_OPACITIES = [
  0.05, 0.14, 0.28, 0.48, 0.74, 1, 0.74, 0.48, 0.28, 0.14, 0.05,
];

// Single shared native-driven shimmer timeline across all mounted skeletons.
const sharedShimmerProgress = new Animated.Value(0);
let activeShimmerCount = 0;
let sharedLoopAnimation: Animated.CompositeAnimation | null = null;

function startSharedShimmerIfNeeded() {
  if (sharedLoopAnimation || activeShimmerCount <= 0) return;
  sharedShimmerProgress.setValue(0);
  sharedLoopAnimation = Animated.loop(
    Animated.timing(sharedShimmerProgress, {
      toValue: 1,
      duration: SHIMMER_DURATION_MS,
      easing: Easing.inOut(Easing.ease),
      useNativeDriver: true,
    })
  );
  sharedLoopAnimation.start();
}

function stopSharedShimmerIfIdle() {
  if (activeShimmerCount > 0 || !sharedLoopAnimation) return;
  sharedLoopAnimation.stop();
  sharedLoopAnimation = null;
  sharedShimmerProgress.setValue(0);
}

/** Subscribes to system Reduce Motion preference. */
export function useReducedMotion(): boolean {
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduceMotion(Boolean(enabled));
      })
      .catch(() => {});

    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      (enabled) => {
        setReduceMotion(Boolean(enabled));
      }
    );

    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  return reduceMotion;
}

/**
 * Delays showing a skeleton by `delayMs` (default 250 ms) so fast loads never
 * flash placeholder blocks.
 */
export function useDelayedLoading(
  isLoading: boolean,
  delayMs = 250
): boolean {
  const [showSkeleton, setShowSkeleton] = useState(false);

  useEffect(() => {
    if (!isLoading) {
      setShowSkeleton(false);
      return;
    }

    const timer = setTimeout(() => {
      setShowSkeleton(true);
    }, delayMs);

    return () => clearTimeout(timer);
  }, [isLoading, delayMs]);

  return isLoading && showSkeleton;
}

type SkeletonProps = {
  width?: number | `${number}%`;
  height?: number | `${number}%`;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
};

/**
 * Theme-aware placeholder block with a single shared native-driven diagonal
 * shimmer sweep (disabled when Reduce Motion is active).
 */
export function Skeleton({
  width,
  height,
  borderRadius = RADIUS.sharp,
  style,
}: SkeletonProps) {
  const { isDark } = useTheme();
  const reduceMotion = useReducedMotion();
  const [measuredWidth, setMeasuredWidth] = useState(
    typeof width === "number" ? width : 220
  );

  useEffect(() => {
    if (reduceMotion) return;
    activeShimmerCount += 1;
    startSharedShimmerIfNeeded();

    return () => {
      activeShimmerCount = Math.max(0, activeShimmerCount - 1);
      stopSharedShimmerIfIdle();
    };
  }, [reduceMotion]);

  const handleLayout = (event: LayoutChangeEvent) => {
    const nextWidth = event.nativeEvent.layout.width;
    if (nextWidth > 0 && Math.abs(nextWidth - measuredWidth) > 2) {
      setMeasuredWidth(nextWidth);
    }
  };

  const baseColor = isDark ? "#2C272E" : "#E6E0D4";
  const highlightRgb = isDark ? "255, 255, 255" : "253, 251, 247";
  const peakAlpha = isDark ? 0.1 : 0.62;
  const sweepWidth = Math.max(88, Math.round(measuredWidth * 0.55));

  const translateX = sharedShimmerProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [-sweepWidth * 1.35, measuredWidth + sweepWidth * 0.65],
  });

  return (
    <View
      onLayout={handleLayout}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.base,
        {
          backgroundColor: baseColor,
          borderRadius,
          width,
          height,
        },
        style,
      ]}
    >
      {!reduceMotion ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.sweep,
            {
              width: sweepWidth,
              transform: [{ translateX }, { rotate: "18deg" }],
            },
          ]}
        >
          {SHIMMER_BAND_OPACITIES.map((factor, index) => (
            <View
              key={index}
              style={{
                flex: 1,
                backgroundColor: `rgba(${highlightRgb}, ${(peakAlpha * factor).toFixed(3)})`,
              }}
            />
          ))}
        </Animated.View>
      ) : null}
    </View>
  );
}

type SkeletonCrossfadeProps = {
  isLoading: boolean;
  showSkeleton: boolean;
  skeleton: ReactNode;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  fill?: boolean;
  accessibilityLabel?: string;
};

/**
 * Coordinates the 250 ms blank grace window, skeleton appearance, and smooth
 * crossfade into real content once loading finishes.
 */
export function SkeletonCrossfade({
  isLoading,
  showSkeleton,
  skeleton,
  children,
  style,
  fill = false,
  accessibilityLabel = "Loading content",
}: SkeletonCrossfadeProps) {
  const reduceMotion = useReducedMotion();
  const [exitingSkeleton, setExitingSkeleton] = useState(false);
  const wasShowingSkeletonRef = useRef(false);
  const contentOpacity = useRef(new Animated.Value(isLoading ? 0 : 1)).current;
  const skeletonOpacity = useRef(
    new Animated.Value(showSkeleton ? 1 : 0)
  ).current;

  useEffect(() => {
    if (isLoading) {
      contentOpacity.setValue(0);
      if (showSkeleton) {
        wasShowingSkeletonRef.current = true;
        setExitingSkeleton(false);
        if (reduceMotion) {
          skeletonOpacity.setValue(1);
        } else {
          skeletonOpacity.setValue(0);
          Animated.timing(skeletonOpacity, {
            toValue: 1,
            duration: 160,
            easing: Easing.out(Easing.ease),
            useNativeDriver: true,
          }).start();
        }
      }
      return;
    }

    if (wasShowingSkeletonRef.current && !reduceMotion) {
      wasShowingSkeletonRef.current = false;
      setExitingSkeleton(true);
      Animated.parallel([
        Animated.timing(contentOpacity, {
          toValue: 1,
          duration: 240,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(skeletonOpacity, {
          toValue: 0,
          duration: 220,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
      ]).start(({ finished }) => {
        if (finished) {
          setExitingSkeleton(false);
        }
      });
    } else {
      wasShowingSkeletonRef.current = false;
      setExitingSkeleton(false);
      skeletonOpacity.setValue(0);
      contentOpacity.setValue(1);
    }
  }, [isLoading, showSkeleton, reduceMotion, contentOpacity, skeletonOpacity]);

  if (isLoading && !showSkeleton) {
    return <View style={[fill ? styles.fill : undefined, style]} />;
  }

  return (
    <View style={[fill ? styles.fill : undefined, style]}>
      {!isLoading ? (
        <Animated.View
          style={[fill ? styles.fill : undefined, { opacity: contentOpacity }]}
        >
          {children}
        </Animated.View>
      ) : null}
      {(isLoading && showSkeleton) || exitingSkeleton ? (
        <Animated.View
          pointerEvents={isLoading ? "auto" : "none"}
          accessible={isLoading}
          accessibilityLabel={isLoading ? accessibilityLabel : undefined}
          style={[
            fill && !exitingSkeleton ? styles.fill : undefined,
            exitingSkeleton
              ? fill
                ? StyleSheet.absoluteFill
                : styles.overlay
              : undefined,
            { opacity: skeletonOpacity },
          ]}
        >
          {skeleton}
        </Animated.View>
      ) : null}
    </View>
  );
}

type FadeInImageProps = {
  uri: string;
  style?: StyleProp<ImageStyle>;
  containerStyle?: StyleProp<ViewStyle>;
  resizeMode?: ImageResizeMode;
  borderRadius?: number;
  fallback?: ReactNode;
  onLoadStateChange?: (loaded: boolean) => void;
};

/**
 * Renders a shimmer skeleton while the photo loads, then fades the photo in.
 */
export function FadeInImage({
  uri,
  style,
  containerStyle,
  resizeMode = "cover",
  borderRadius = RADIUS.sharp,
  fallback,
  onLoadStateChange,
}: FadeInImageProps) {
  const reduceMotion = useReducedMotion();
  const [status, setStatus] = useState<"loading" | "loaded" | "error">(
    "loading"
  );
  const [showOverlaySkeleton, setShowOverlaySkeleton] = useState(true);
  const imageOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    setStatus("loading");
    setShowOverlaySkeleton(true);
    imageOpacity.setValue(0);
    onLoadStateChange?.(false);
  }, [uri, imageOpacity, onLoadStateChange]);

  const handleLoad = () => {
    setStatus("loaded");
    onLoadStateChange?.(true);
    if (reduceMotion) {
      imageOpacity.setValue(1);
      setShowOverlaySkeleton(false);
      return;
    }

    Animated.timing(imageOpacity, {
      toValue: 1,
      duration: 220,
      easing: Easing.out(Easing.ease),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) {
        setShowOverlaySkeleton(false);
      }
    });
  };

  const handleError = () => {
    setStatus("error");
    setShowOverlaySkeleton(false);
    onLoadStateChange?.(false);
  };

  return (
    <View style={[StyleSheet.absoluteFill, containerStyle]}>
      {status === "error" && fallback ? (
        fallback
      ) : (
        <Animated.Image
          source={{ uri }}
          resizeMode={resizeMode}
          onLoad={handleLoad}
          onError={handleError}
          style={[{ width: "100%", height: "100%" }, style, { opacity: imageOpacity }]}
        />
      )}
      {showOverlaySkeleton && status !== "error" ? (
        <Skeleton
          borderRadius={borderRadius}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    overflow: "hidden",
  },
  sweep: {
    position: "absolute",
    top: "-60%",
    bottom: "-60%",
    left: 0,
    flexDirection: "row",
  },
  fill: {
    flex: 1,
  },
  overlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
  },
});
