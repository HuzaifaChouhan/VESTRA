import { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Platform,
  type GestureResponderEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";

const PULL_THRESHOLD = 120;
const PULL_DEADZONE = 14;
const MIN_REFRESH_MS = 760;

/**
 * Maps raw pull distance to an uncapped, rubber-band damped ratio where 1.0 equals `threshold`.
 */
function computeDampedProgress(pullDistance: number, threshold: number): number {
  if (pullDistance <= 0 || threshold <= 0) return 0;
  const ratio = pullDistance / threshold;
  if (ratio <= 1) return ratio;
  return 1 + Math.pow(ratio - 1, 0.7) * 0.6;
}

export function useWardrobeRefresh(onRefresh: () => Promise<void>) {
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isPulling, setIsPulling] = useState(false);
  const [isArmed, setIsArmed] = useState(false);

  const pullProgress = useRef(new Animated.Value(0)).current;
  const rawPullRef = useRef(0);
  const scrollYRef = useRef(0);
  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const isTrackingRef = useRef(false);
  const isRefreshingRef = useRef(false);
  const isMountedRef = useRef(true);
  const minTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onRefreshRef = useRef(onRefresh);
  onRefreshRef.current = onRefresh;

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (minTimerRef.current) {
        clearTimeout(minTimerRef.current);
        minTimerRef.current = null;
      }
    };
  }, []);

  const resetPull = useCallback(() => {
    rawPullRef.current = 0;
    setIsArmed(false);
    Animated.timing(pullProgress, {
      toValue: 0,
      duration: 200,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start(({ finished }) => {
      if (finished && isMountedRef.current && !isRefreshingRef.current) {
        setIsPulling(false);
      }
    });
  }, [pullProgress]);

  const triggerRefresh = useCallback(async () => {
    if (isRefreshingRef.current) return;

    isRefreshingRef.current = true;
    rawPullRef.current = 0;
    setIsRefreshing(true);
    setIsPulling(true);
    setIsArmed(false);

    // Settle into the fixed indicator height while refreshing.
    Animated.timing(pullProgress, {
      toValue: 1,
      duration: 160,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();

    const minDelay = new Promise<void>((resolve) => {
      minTimerRef.current = setTimeout(() => {
        minTimerRef.current = null;
        resolve();
      }, MIN_REFRESH_MS);
    });

    try {
      await Promise.all([onRefreshRef.current(), minDelay]);
    } catch (error) {
      console.warn("Refresh failed:", error);
    } finally {
      if (minTimerRef.current) {
        clearTimeout(minTimerRef.current);
        minTimerRef.current = null;
      }
      if (isMountedRef.current) {
        isRefreshingRef.current = false;
        setIsRefreshing(false);
        Animated.timing(pullProgress, {
          toValue: 0,
          duration: 180,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: false,
        }).start(({ finished }) => {
          if (finished && isMountedRef.current && !isRefreshingRef.current) {
            setIsPulling(false);
          }
        });
      }
    }
  }, [pullProgress]);

  const onTouchStart = useCallback((event: GestureResponderEvent) => {
    if (isRefreshingRef.current) return;
    if (scrollYRef.current <= 2) {
      startXRef.current = event.nativeEvent.pageX;
      startYRef.current = event.nativeEvent.pageY;
      isTrackingRef.current = true;
    } else {
      isTrackingRef.current = false;
    }
  }, []);

  const onTouchMove = useCallback(
    (event: GestureResponderEvent) => {
      if (!isTrackingRef.current || isRefreshingRef.current) return;

      if (scrollYRef.current > 2) {
        isTrackingRef.current = false;
        resetPull();
        return;
      }

      const dx = event.nativeEvent.pageX - startXRef.current;
      const dy = event.nativeEvent.pageY - startYRef.current;

      // Ignore horizontal swipes (e.g. paging between tabs).
      if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
        isTrackingRef.current = false;
        resetPull();
        return;
      }
      if (dy <= PULL_DEADZONE) {
        if (rawPullRef.current > 0) {
          rawPullRef.current = 0;
          pullProgress.setValue(0);
          setIsArmed(false);
        }
        return;
      }

      rawPullRef.current = dy;
      const damped = computeDampedProgress(
        dy - PULL_DEADZONE,
        PULL_THRESHOLD - PULL_DEADZONE
      );
      pullProgress.setValue(damped);

      setIsPulling(true);
      setIsArmed(dy >= PULL_THRESHOLD);
    },
    [pullProgress, resetPull]
  );

  const onTouchEndOrCancel = useCallback(() => {
    if (!isTrackingRef.current) return;
    isTrackingRef.current = false;

    if (rawPullRef.current >= PULL_THRESHOLD && !isRefreshingRef.current) {
      void triggerRefresh();
    } else {
      resetPull();
    }
  }, [resetPull, triggerRefresh]);

  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const y = event.nativeEvent.contentOffset.y;
      scrollYRef.current = y;

      if (
        Platform.OS === "ios" &&
        !isTrackingRef.current &&
        !isRefreshingRef.current &&
        y < -4
      ) {
        const absY = Math.abs(y);
        rawPullRef.current = absY;
        const damped = computeDampedProgress(absY, PULL_THRESHOLD);
        pullProgress.setValue(damped);
        setIsPulling(true);
        setIsArmed(absY >= PULL_THRESHOLD);
      }
    },
    [pullProgress]
  );

  const onScrollEndDrag = useCallback(() => {
    if (
      Platform.OS === "ios" &&
      rawPullRef.current >= PULL_THRESHOLD &&
      !isRefreshingRef.current
    ) {
      isTrackingRef.current = false;
      void triggerRefresh();
    }
  }, [triggerRefresh]);

  const setScrollY = useCallback((y: number) => {
    scrollYRef.current = y;
  }, []);

  return {
    isRefreshing,
    isPulling,
    isArmed,
    pullProgress,
    triggerRefresh,
    setScrollY,
    containerProps: {
      onTouchStart,
      onTouchMove,
      onTouchEnd: onTouchEndOrCancel,
      onTouchCancel: onTouchEndOrCancel,
    },
    scrollProps: {
      onScroll,
      onScrollEndDrag,
      scrollEventThrottle: 16 as const,
    },
  };
}
