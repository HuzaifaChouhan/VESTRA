import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  StyleSheet,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import {
  GestureDetector,
  GestureStateManager,
  useNativeGesture,
  usePanGesture,
  type NativeGesture,
  type PanGesture,
} from "react-native-gesture-handler";
import {
  runOnJS,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";

import {
  RefreshErrorBanner,
  WardrobeRefreshIndicator,
} from "./WardrobeRefreshIndicator";

const PULL_THRESHOLD = 120;
const ACTIVATION_SLOP = 8;
const TOP_SCROLL_TOLERANCE = 2;
const MIN_REFRESH_MS = 760;
const MAX_REFRESH_MS = 8000;
const ERROR_BANNER_MS = 4500;

type PullToRefreshContextValue = {
  panGesture: PanGesture;
  pagerGesture: NativeGesture;
  setScrollY: (y: number) => void;
};

const PullToRefreshContext = createContext<PullToRefreshContextValue | null>(
  null
);

const NOOP_SET_SCROLL_Y = (_y: number) => {};

type PullToRefreshProps = {
  onRefresh: () => Promise<boolean | void>;
  children: ReactNode;
  topInset?: number;
  hasTabPager?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

export function PullToRefresh({
  onRefresh,
  children,
  topInset = 0,
  hasTabPager = false,
  accessibilityLabel = "Refreshing wardrobe",
  style,
}: PullToRefreshProps) {
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isPulling, setIsPulling] = useState(false);
  const [isArmed, setIsArmed] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);

  const pullProgress = useSharedValue(0);
  const scrollY = useSharedValue(0);
  const isRefreshingShared = useSharedValue(false);
  const isArmedShared = useSharedValue(false);
  const hasActivated = useSharedValue(false);
  const lastTranslationY = useSharedValue(0);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  const gestureEligible = useSharedValue(false);
  const gestureDecided = useSharedValue(false);

  const isMountedRef = useRef(true);
  const isRefreshingRef = useRef(false);
  const minTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const maxTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const errorTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onRefreshRef = useRef(onRefresh);
  onRefreshRef.current = onRefresh;

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (minTimerRef.current) clearTimeout(minTimerRef.current);
      if (maxTimerRef.current) clearTimeout(maxTimerRef.current);
      if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    };
  }, []);

  const dismissError = useCallback(() => {
    if (errorTimerRef.current) {
      clearTimeout(errorTimerRef.current);
      errorTimerRef.current = null;
    }
    setRefreshError(null);
  }, []);

  const showTemporaryError = useCallback((message: string) => {
    if (!isMountedRef.current) return;
    if (errorTimerRef.current) {
      clearTimeout(errorTimerRef.current);
    }
    setRefreshError(message);
    errorTimerRef.current = setTimeout(() => {
      errorTimerRef.current = null;
      if (isMountedRef.current) {
        setRefreshError(null);
      }
    }, ERROR_BANNER_MS);
  }, []);

  const handlePullStart = useCallback(() => {
    if (!isMountedRef.current) return;
    setIsPulling(true);
  }, []);

  const handlePullReset = useCallback(() => {
    if (!isMountedRef.current || isRefreshingRef.current) return;
    setIsPulling(false);
    setIsArmed(false);
  }, []);

  const handleRefreshTriggered = useCallback(async () => {
    if (isRefreshingRef.current) return;

    isRefreshingRef.current = true;
    isRefreshingShared.value = true;
    isArmedShared.value = false;
    setIsRefreshing(true);
    setIsPulling(true);
    setIsArmed(false);
    dismissError();

    const minDelay = new Promise<void>((resolve) => {
      minTimerRef.current = setTimeout(() => {
        minTimerRef.current = null;
        resolve();
      }, MIN_REFRESH_MS);
    });

    const refreshWithTimeout = new Promise<boolean | void>((resolve, reject) => {
      maxTimerRef.current = setTimeout(() => {
        maxTimerRef.current = null;
        reject(new Error("Refresh timed out. Please try again."));
      }, MAX_REFRESH_MS);

      Promise.resolve(onRefreshRef.current()).then(
        (result) => {
          if (maxTimerRef.current) {
            clearTimeout(maxTimerRef.current);
            maxTimerRef.current = null;
          }
          resolve(result);
        },
        (err) => {
          if (maxTimerRef.current) {
            clearTimeout(maxTimerRef.current);
            maxTimerRef.current = null;
          }
          reject(err);
        }
      );
    });

    try {
      const [result] = await Promise.all([refreshWithTimeout, minDelay]);
      if (result === false) {
        showTemporaryError("Could not refresh. Please try again.");
      }
    } catch (error) {
      const message =
        error instanceof Error && error.message.trim()
          ? error.message
          : "Could not refresh. Please try again.";
      showTemporaryError(message);
    } finally {
      if (minTimerRef.current) {
        clearTimeout(minTimerRef.current);
        minTimerRef.current = null;
      }
      if (maxTimerRef.current) {
        clearTimeout(maxTimerRef.current);
        maxTimerRef.current = null;
      }
      if (isMountedRef.current) {
        isRefreshingRef.current = false;
        isRefreshingShared.value = false;
        setIsRefreshing(false);
        pullProgress.value = withSpring(
          0,
          { damping: 20, stiffness: 260, mass: 0.8 },
          (finished) => {
            if (finished && !isRefreshingShared.value) {
              runOnJS(handlePullReset)();
            }
          }
        );
      }
    }
  }, [
    dismissError,
    handlePullReset,
    isArmedShared,
    isRefreshingShared,
    pullProgress,
    showTemporaryError,
  ]);

  const setScrollY = useCallback(
    (y: number) => {
      scrollY.value = y;
    },
    [scrollY]
  );

  const pagerGesture = useNativeGesture({});

  const panGesture = usePanGesture({
    manualActivation: true,
    shouldCancelWhenOutside: false,
    block: hasTabPager ? pagerGesture : undefined,
    onTouchesDown: (event) => {
      "worklet";
      if (event.numberOfTouches !== 1) {
        gestureEligible.value = false;
        gestureDecided.value = true;
        GestureStateManager.fail(event.handlerTag);
        return;
      }
      if (isRefreshingShared.value || scrollY.value > TOP_SCROLL_TOLERANCE) {
        gestureEligible.value = false;
        gestureDecided.value = true;
        GestureStateManager.fail(event.handlerTag);
        return;
      }
      const touch = event.changedTouches[0];
      if (!touch) {
        gestureEligible.value = false;
        gestureDecided.value = true;
        GestureStateManager.fail(event.handlerTag);
        return;
      }
      startX.value = touch.absoluteX;
      startY.value = touch.absoluteY;
      gestureEligible.value = true;
      gestureDecided.value = false;
    },
    onTouchesMove: (event) => {
      "worklet";
      if (!gestureEligible.value || gestureDecided.value) return;

      if (isRefreshingShared.value || scrollY.value > TOP_SCROLL_TOLERANCE) {
        gestureEligible.value = false;
        gestureDecided.value = true;
        GestureStateManager.fail(event.handlerTag);
        return;
      }

      const touch = event.allTouches[0] ?? event.changedTouches[0];
      if (!touch) return;

      const dx = touch.absoluteX - startX.value;
      const dy = touch.absoluteY - startY.value;
      const absDx = Math.abs(dx);
      const absDy = Math.abs(dy);

      if (absDx < ACTIVATION_SLOP && absDy < ACTIVATION_SLOP) return;

      if (dy <= 0 || absDx > absDy * 0.85) {
        gestureEligible.value = false;
        gestureDecided.value = true;
        GestureStateManager.fail(event.handlerTag);
        return;
      }

      gestureDecided.value = true;
      GestureStateManager.activate(event.handlerTag);
    },
    onActivate: () => {
      "worklet";
      hasActivated.value = true;
      lastTranslationY.value = 0;
      runOnJS(handlePullStart)();
    },
    onUpdate: (event) => {
      "worklet";
      if (!hasActivated.value || isRefreshingShared.value) return;

      lastTranslationY.value = event.translationY;
      const pullDy = Math.max(0, event.translationY - ACTIVATION_SLOP);
      const range = PULL_THRESHOLD - ACTIVATION_SLOP;
      const ratio = range > 0 ? pullDy / range : 0;
      const damped =
        ratio <= 1 ? ratio : 1 + Math.pow(ratio - 1, 0.7) * 0.6;

      pullProgress.value = damped;

      const armed = event.translationY >= PULL_THRESHOLD;
      if (armed !== isArmedShared.value) {
        isArmedShared.value = armed;
        runOnJS(setIsArmed)(armed);
      }
    },
    onFinalize: () => {
      "worklet";
      if (!hasActivated.value) return;
      hasActivated.value = false;
      const finalTranslationY = lastTranslationY.value;
      lastTranslationY.value = 0;

      if (isRefreshingShared.value) return;

      if (finalTranslationY >= PULL_THRESHOLD) {
        isRefreshingShared.value = true;
        pullProgress.value = withSpring(1, {
          damping: 18,
          stiffness: 240,
          mass: 0.8,
        });
        runOnJS(handleRefreshTriggered)();
      } else {
        isArmedShared.value = false;
        runOnJS(setIsArmed)(false);
        pullProgress.value = withSpring(
          0,
          { damping: 20, stiffness: 260, mass: 0.8 },
          (finished) => {
            if (finished && !isRefreshingShared.value) {
              runOnJS(handlePullReset)();
            }
          }
        );
      }
    },
  });

  const contextValue = useMemo<PullToRefreshContextValue>(
    () => ({
      panGesture,
      pagerGesture,
      setScrollY,
    }),
    [pagerGesture, panGesture, setScrollY]
  );

  return (
    <PullToRefreshContext.Provider value={contextValue}>
      <GestureDetector gesture={panGesture}>
        <View style={[styles.root, style]}>
          {topInset > 0 ? <View style={{ height: topInset }} /> : null}

          <WardrobeRefreshIndicator
            isRefreshing={isRefreshing}
            isPulling={isPulling}
            isArmed={isArmed}
            pullProgress={pullProgress}
            accessibilityLabel={accessibilityLabel}
          />

          <RefreshErrorBanner
            message={refreshError}
            onDismiss={dismissError}
          />

          <View style={styles.content}>{children}</View>
        </View>
      </GestureDetector>
    </PullToRefreshContext.Provider>
  );
}

/**
 * Registers a scrollable list (`FlatList` / `ScrollView`) to run simultaneously
 * with an enclosing `PullToRefresh` pan gesture and tracks its scroll offset.
 */
export function usePullToRefreshList() {
  const context = useContext(PullToRefreshContext);
  const listGesture = useNativeGesture({
    disallowInterruption: false,
    simultaneousWith: context?.panGesture,
  });

  const setScrollY = context?.setScrollY ?? NOOP_SET_SCROLL_Y;

  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      setScrollY(event.nativeEvent.contentOffset.y);
    },
    [setScrollY]
  );

  return { listGesture, setScrollY, onScroll };
}

/** Exposes the enclosing `PullToRefresh`'s horizontal pager gesture for `TabbedPager`. */
export function usePullToRefreshPager(): NativeGesture | null {
  const context = useContext(PullToRefreshContext);
  return context?.pagerGesture ?? null;
}

/** Exposes `setScrollY` so screens with multiple tabs can sync `scrollY` on tab change. */
export function usePullToRefreshControl() {
  const context = useContext(PullToRefreshContext);
  return {
    setScrollY: context?.setScrollY ?? NOOP_SET_SCROLL_Y,
  };
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { flex: 1 },
});
