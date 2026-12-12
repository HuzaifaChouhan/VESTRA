import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
} from "react";
import {
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import { GestureDetector, useNativeGesture } from "react-native-gesture-handler";

import { RADIUS } from "@/constants/radius";
import { useTheme } from "@/theme/ThemeProvider";
import { usePullToRefreshPager } from "./PullToRefresh";

export type TabItem = {
  key: string;
  label: string;
};

type TabLayout = {
  x: number;
  width: number;
};

type TabbedPagerProps = {
  tabs: readonly TabItem[];
  renderPage: (key: string) => ReactNode;
  initialKey?: string;
  onChange?: (key: string) => void;
};

const TAB_SLIDE_DURATION_MS = 320;

type SegmentedTabsProps = {
  tabs: readonly TabItem[];
  activeIndex: number;
  scrollX: Animated.Value;
  pageWidth: number;
  onSelectTab: (index: number) => void;
};

function SegmentedTabs({
  tabs,
  activeIndex,
  scrollX,
  pageWidth,
  onSelectTab,
}: SegmentedTabsProps) {
  const { colors } = useTheme();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [barWidth, setBarWidth] = useState(0);
  const [tabLayouts, setTabLayouts] = useState<Record<string, TabLayout>>({});

  const allMeasured =
    tabs.length > 0 && tabs.every((tab) => tabLayouts[tab.key] !== undefined);

  // Scroll the selected tab smoothly into view whenever the active tab changes.
  useEffect(() => {
    const activeTab = tabs[activeIndex];
    if (!activeTab || barWidth <= 0) return;
    const layout = tabLayouts[activeTab.key];
    if (!layout) return;

    const targetX = Math.max(0, layout.x + layout.width / 2 - barWidth / 2);
    scrollRef.current?.scrollTo({ x: targetX, animated: true });
  }, [activeIndex, barWidth, tabLayouts, tabs]);

  function handleTabLayout(key: string, event: LayoutChangeEvent) {
    const { x, width } = event.nativeEvent.layout;
    setTabLayouts((prev) => {
      const existing = prev[key];
      if (
        existing &&
        Math.abs(existing.x - x) < 0.5 &&
        Math.abs(existing.width - width) < 0.5
      ) {
        return prev;
      }
      return { ...prev, [key]: { x, width } };
    });
  }

  const pillStyle = useMemo(() => {
    if (!allMeasured) return null;

    if (tabs.length === 1 || pageWidth <= 0) {
      const only = tabLayouts[tabs[0].key];
      return {
        left: only.x,
        width: only.width,
      };
    }

    const inputRange = tabs.map((_, index) => index * pageWidth);
    const xRange = tabs.map((tab) => tabLayouts[tab.key].x);
    const widthRange = tabs.map((tab) => tabLayouts[tab.key].width);

    return {
      transform: [
        {
          translateX: scrollX.interpolate({
            inputRange,
            outputRange: xRange,
            extrapolate: "clamp",
          }),
        },
      ],
      width: scrollX.interpolate({
        inputRange,
        outputRange: widthRange,
        extrapolate: "clamp",
      }),
    };
  }, [allMeasured, pageWidth, scrollX, tabLayouts, tabs]);

  return (
    <View
      onLayout={(event) => setBarWidth(event.nativeEvent.layout.width)}
      style={styles.tabBarOuter}
    >
      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.tabBarContent,
          barWidth > 0 ? { minWidth: barWidth } : null,
        ]}
      >
        {pillStyle && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.pill,
              { backgroundColor: colors.glassActive },
              pillStyle,
            ]}
          />
        )}

        {tabs.map((tab, index) => {
          const isSelected = index === activeIndex;
          const labelColor =
            tabs.length >= 2 && pageWidth > 0
              ? scrollX.interpolate({
                  inputRange: [
                    (index - 1) * pageWidth,
                    index * pageWidth,
                    (index + 1) * pageWidth,
                  ],
                  outputRange: [colors.textMuted, colors.text, colors.textMuted],
                  extrapolate: "clamp",
                })
              : isSelected
                ? colors.text
                : colors.textMuted;

          return (
            <Pressable
              key={tab.key}
              onPress={() => onSelectTab(index)}
              onLayout={(event) => handleTabLayout(tab.key, event)}
              accessibilityRole="tab"
              accessibilityLabel={tab.label}
              accessibilityState={{ selected: isSelected }}
              style={styles.tabButton}
            >
              <Animated.Text
                numberOfLines={1}
                style={[styles.tabLabel, { color: labelColor }]}
              >
                {tab.label.toUpperCase()}
              </Animated.Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

export function TabbedPager({
  tabs,
  renderPage,
  initialKey,
  onChange,
}: TabbedPagerProps) {
  const initialIndex = useMemo(() => {
    if (!initialKey) return 0;
    const found = tabs.findIndex((tab) => tab.key === initialKey);
    return found >= 0 ? found : 0;
  }, [initialKey, tabs]);

  const [activeKey, setActiveKey] = useState<string>(
    () => tabs[initialIndex]?.key ?? ""
  );
  const [pageWidth, setPageWidth] = useState(0);

  const activeIndex = useMemo(() => {
    if (tabs.length === 0) return 0;
    const idx = tabs.findIndex((tab) => tab.key === activeKey);
    return idx >= 0 ? idx : 0;
  }, [activeKey, tabs]);

  const pagerRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const scrollX = useRef(new Animated.Value(0)).current;
  const programmaticScrollX = useRef(new Animated.Value(0)).current;
  const currentScrollXRef = useRef(0);
  const isProgrammaticRef = useRef(false);
  const activeAnimRef = useRef<Animated.CompositeAnimation | null>(null);
  const hasInitializedOffsetRef = useRef(false);
  const prevPageWidthRef = useRef(0);
  const prevActiveKeyRef = useRef(activeKey);
  const isDraggingRef = useRef(false);

  const externalPagerGesture = usePullToRefreshPager();
  const fallbackPagerGesture = useNativeGesture({});
  const pagerGesture = externalPagerGesture ?? fallbackPagerGesture;

  // Keep activeKey valid if tabs change (e.g. an occasion is removed).
  useEffect(() => {
    const currentTab = tabs[activeIndex];
    if (currentTab && currentTab.key !== activeKey) {
      setActiveKey(currentTab.key);
      if (pageWidth > 0 && !isDraggingRef.current && !isProgrammaticRef.current) {
        const targetX = activeIndex * pageWidth;
        currentScrollXRef.current = targetX;
        scrollX.setValue(targetX);
        pagerRef.current?.scrollTo({ x: targetX, animated: false });
      }
    }
  }, [activeIndex, activeKey, pageWidth, scrollX, tabs]);

  // Notify parent when the active tab key changes.
  useEffect(() => {
    if (prevActiveKeyRef.current !== activeKey) {
      prevActiveKeyRef.current = activeKey;
      onChange?.(activeKey);
    }
  }, [activeKey, onChange]);

  // Keep scroll position aligned on initial layout or container width resize.
  useEffect(() => {
    if (pageWidth <= 0) return;
    if (hasInitializedOffsetRef.current && prevPageWidthRef.current === pageWidth) {
      return;
    }
    hasInitializedOffsetRef.current = true;
    prevPageWidthRef.current = pageWidth;
    const targetX = activeIndex * pageWidth;
    currentScrollXRef.current = targetX;
    scrollX.setValue(targetX);
    pagerRef.current?.scrollTo({ x: targetX, animated: false });
  }, [activeIndex, pageWidth, scrollX]);

  // Clean up any running animation on unmount.
  useEffect(() => {
    return () => {
      activeAnimRef.current?.stop();
      programmaticScrollX.removeAllListeners();
    };
  }, [programmaticScrollX]);

  const stopProgrammaticSlide = useCallback(() => {
    if (activeAnimRef.current) {
      activeAnimRef.current.stop();
      activeAnimRef.current = null;
    }
    programmaticScrollX.removeAllListeners();
    isProgrammaticRef.current = false;
  }, [programmaticScrollX]);

  const handleSelectTab = useCallback(
    (index: number) => {
      const targetTab = tabs[index];
      if (!targetTab) return;

      setActiveKey(targetTab.key);

      if (pageWidth <= 0) return;
      const targetX = index * pageWidth;
      const startX = currentScrollXRef.current;

      if (Math.abs(targetX - startX) < 1) {
        pagerRef.current?.scrollTo({ x: targetX, animated: false });
        scrollX.setValue(targetX);
        return;
      }

      stopProgrammaticSlide();
      isProgrammaticRef.current = true;
      programmaticScrollX.setValue(startX);

      const listenerId = programmaticScrollX.addListener(({ value }) => {
        currentScrollXRef.current = value;
        scrollX.setValue(value);
        pagerRef.current?.scrollTo({ x: value, animated: false });
      });

      const anim = Animated.timing(programmaticScrollX, {
        toValue: targetX,
        duration: TAB_SLIDE_DURATION_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      });

      activeAnimRef.current = anim;
      anim.start(({ finished }) => {
        programmaticScrollX.removeListener(listenerId);
        if (activeAnimRef.current === anim) {
          activeAnimRef.current = null;
          isProgrammaticRef.current = false;
        }
        if (finished) {
          currentScrollXRef.current = targetX;
          scrollX.setValue(targetX);
          pagerRef.current?.scrollTo({ x: targetX, animated: false });
        }
      });
    },
    [pageWidth, programmaticScrollX, scrollX, stopProgrammaticSlide, tabs]
  );

  const handleScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (isProgrammaticRef.current) return;
      const x = event.nativeEvent.contentOffset.x;
      currentScrollXRef.current = x;
      scrollX.setValue(x);

      if (pageWidth > 0) {
        const nearest = Math.round(x / pageWidth);
        const clamped = Math.max(0, Math.min(tabs.length - 1, nearest));
        const nextTab = tabs[clamped];
        if (nextTab && nextTab.key !== activeKey) {
          setActiveKey(nextTab.key);
        }
      }
    },
    [activeKey, pageWidth, scrollX, tabs]
  );

  const handleScrollBeginDrag = useCallback(() => {
    isDraggingRef.current = true;
    if (isProgrammaticRef.current) {
      stopProgrammaticSlide();
    }
  }, [stopProgrammaticSlide]);

  const handleScrollEndDrag = useCallback(() => {
    isDraggingRef.current = false;
  }, []);

  const handleMomentumEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      isDraggingRef.current = false;
      if (isProgrammaticRef.current || pageWidth <= 0) return;
      const x = event.nativeEvent.contentOffset.x;
      currentScrollXRef.current = x;
      scrollX.setValue(x);
      const nextIndex = Math.max(
        0,
        Math.min(tabs.length - 1, Math.round(x / pageWidth))
      );
      const nextTab = tabs[nextIndex];
      if (nextTab) {
        setActiveKey(nextTab.key);
      }
    },
    [pageWidth, scrollX, tabs]
  );

  return (
    <View style={styles.container}>
      <View style={styles.tabRowContainer}>
        <SegmentedTabs
          tabs={tabs}
          activeIndex={activeIndex}
          scrollX={scrollX}
          pageWidth={pageWidth}
          onSelectTab={handleSelectTab}
        />
      </View>

      <View
        style={styles.pagerWrap}
        onLayout={(event) => {
          const nextWidth = event.nativeEvent.layout.width;
          if (nextWidth > 0 && Math.abs(nextWidth - pageWidth) > 0.5) {
            setPageWidth(nextWidth);
          }
        }}
      >
        {pageWidth > 0 && (
          <GestureDetector gesture={pagerGesture}>
            <ScrollView
              ref={pagerRef}
              horizontal
              pagingEnabled
              bounces={false}
              overScrollMode="never"
              directionalLockEnabled
              nestedScrollEnabled
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              scrollEventThrottle={16}
              onScroll={handleScroll}
              onScrollBeginDrag={handleScrollBeginDrag}
              onMomentumScrollEnd={handleMomentumEnd}
              onScrollEndDrag={handleScrollEndDrag}
            >
              {tabs.map((tab, index) => {
                const shouldRender = Math.abs(index - activeIndex) <= 1;
                return (
                  <View key={tab.key} style={[styles.page, { width: pageWidth }]}>
                    {shouldRender ? renderPage(tab.key) : null}
                  </View>
                );
              })}
            </ScrollView>
          </GestureDetector>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  tabRowContainer: {
    paddingHorizontal: 16,
    paddingBottom: 6,
  },
  tabBarOuter: {
    width: "100%",
  },
  tabBarContent: {
    flexDirection: "row",
    alignItems: "center",
    position: "relative",
  },
  pill: {
    position: "absolute",
    top: 2,
    bottom: 2,
    borderRadius: RADIUS.pill,
  },
  tabButton: {
    flexGrow: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  tabLabel: {
    fontSize: 11.5,
    fontWeight: "600",
    letterSpacing: 1,
  },
  pagerWrap: {
    flex: 1,
  },
  page: {
    flex: 1,
  },
});
