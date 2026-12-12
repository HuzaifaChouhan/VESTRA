import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useRef, useState, type ComponentRef } from "react";
import {
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type ImageSourcePropType,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  interpolateColor,
  runOnJS,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { RADIUS } from "@/constants/radius";
import { useWalkthrough } from "@/onboarding/WalkthroughProvider";

const SERIF_FONT = Platform.select({
  ios: "Georgia",
  android: "serif",
  default: "Georgia, serif",
});

const PAGE_BACKGROUNDS = ["#F7F4EE", "#E4EDE2", "#161614"] as const;

const HANGER_ITEMS: {
  id: string;
  kind: "image" | "shape";
  source?: ImageSourcePropType;
  color?: string;
  width: number;
  height: number;
  swingDeg: number;
  durationMs: number;
  delayMs: number;
}[] = [
  {
    id: "sage-top",
    kind: "shape",
    color: "#96B591",
    width: 58,
    height: 82,
    swingDeg: 3.4,
    durationMs: 2600,
    delayMs: 0,
  },
  {
    id: "closet-all",
    kind: "image",
    source: require("@/assets/closet/all.png"),
    width: 96,
    height: 138,
    swingDeg: -4.2,
    durationMs: 2900,
    delayMs: 220,
  },
  {
    id: "purple-coat",
    kind: "shape",
    color: "#6D3BC9",
    width: 64,
    height: 112,
    swingDeg: 3.8,
    durationMs: 2750,
    delayMs: 420,
  },
  {
    id: "closet-fav",
    kind: "image",
    source: require("@/assets/closet/favorites.png"),
    width: 92,
    height: 132,
    swingDeg: -3.5,
    durationMs: 3100,
    delayMs: 140,
  },
  {
    id: "taupe-shirt",
    kind: "shape",
    color: "#D6CABA",
    width: 54,
    height: 76,
    swingDeg: 4.1,
    durationMs: 2500,
    delayMs: 560,
  },
];

function SwayingHanger({
  item,
}: {
  item: (typeof HANGER_ITEMS)[number];
}) {
  const angle = useSharedValue(-item.swingDeg * 0.55);

  useEffect(() => {
    angle.value = withDelay(
      item.delayMs,
      withRepeat(
        withSequence(
          withTiming(item.swingDeg, {
            duration: item.durationMs,
            easing: Easing.inOut(Easing.sin),
          }),
          withTiming(-item.swingDeg, {
            duration: item.durationMs,
            easing: Easing.inOut(Easing.sin),
          })
        ),
        -1,
        false
      )
    );
  }, [angle, item.delayMs, item.durationMs, item.swingDeg]);

  const pivotOffset = item.height * 0.5 + 14;

  const swingStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: -pivotOffset },
      { rotateZ: `${angle.value}deg` },
      { translateY: pivotOffset },
    ],
  }));

  if (item.kind === "image" && item.source) {
    return (
      <Animated.View style={[styles.hangerUnit, swingStyle]}>
        <View style={styles.hookNeck} />
        <Image
          source={item.source}
          style={{
            width: item.width,
            height: item.height,
            marginTop: -24,
          }}
          resizeMode="contain"
        />
      </Animated.View>
    );
  }

  return (
    <Animated.View style={[styles.hangerUnit, swingStyle]}>
      <View style={styles.hookNeck} />
      <View style={styles.hangerShoulders}>
        <View style={styles.hangerShoulderLeft} />
        <View style={styles.hangerShoulderRight} />
      </View>
      <View
        style={[
          styles.garmentShape,
          {
            width: item.width,
            height: item.height,
            backgroundColor: item.color,
          },
        ]}
      />
    </Animated.View>
  );
}

function ClosetPageVisual() {
  return (
    <View style={styles.closetStage}>
      {/* Full-width warm brass rail */}
      <View style={styles.brassRailBar}>
        <View style={styles.brassHighlight} />
        <View style={styles.brassCore} />
        <View style={styles.brassShadow} />
      </View>

      {/* Hanging garments gently swaying */}
      <View style={styles.hangersRow}>
        {HANGER_ITEMS.map((item) => (
          <SwayingHanger key={item.id} item={item} />
        ))}
      </View>
    </View>
  );
}

function OutfitsPageVisual({
  scrollX,
  pageWidth,
}: {
  scrollX: SharedValue<number>;
  pageWidth: number;
}) {
  const cardSlideStyle = useAnimatedStyle(() => {
    const progress = pageWidth > 0 ? scrollX.value / pageWidth : 1;
    const distance = progress - 1;

    return {
      opacity: interpolate(
        Math.abs(distance),
        [0, 0.75],
        [1, 0.15],
        Extrapolation.CLAMP
      ),
      transform: [
        {
          translateX: interpolate(
            distance,
            [-1, 0, 1],
            [56, 0, -56],
            Extrapolation.CLAMP
          ),
        },
        {
          translateY: interpolate(
            Math.abs(distance),
            [0, 1],
            [0, 18],
            Extrapolation.CLAMP
          ),
        },
      ],
    };
  });

  return (
    <View style={styles.centerVisualStage}>
      <Animated.View style={[styles.outfitShowcaseCard, cardSlideStyle]}>
        <Text style={styles.outfitShowcaseTitle}>Saturday brunch</Text>
        <View style={styles.outfitPiecesStack}>
          <View style={styles.pieceTop} />
          <View style={styles.pieceBottom} />
          <View style={styles.pieceShoes} />
        </View>
      </Animated.View>
    </View>
  );
}

function EverydayPageVisual({
  scrollX,
  pageWidth,
}: {
  scrollX: SharedValue<number>;
  pageWidth: number;
}) {
  const glowStyle = useAnimatedStyle(() => {
    const progress = pageWidth > 0 ? scrollX.value / pageWidth : 2;
    const focus = interpolate(
      progress,
      [1.2, 2],
      [0.45, 1],
      Extrapolation.CLAMP
    );
    return {
      opacity: focus,
      transform: [{ scale: 0.9 + focus * 0.1 }],
    };
  });

  return (
    <View style={styles.centerVisualStage}>
      <Animated.View style={[styles.sageGlowStage, glowStyle]}>
        {/* Feathered concentric sage glow circles */}
        {[
          { size: 236, opacity: 0.06 },
          { size: 196, opacity: 0.09 },
          { size: 158, opacity: 0.12 },
          { size: 120, opacity: 0.13 },
        ].map((ring) => (
          <View
            key={ring.size}
            style={{
              position: "absolute",
              width: ring.size,
              height: ring.size,
              borderRadius: ring.size / 2,
              backgroundColor: "#8FAE8B",
              opacity: ring.opacity,
            }}
          />
        ))}

        <View style={styles.everydayContent}>
          <Ionicons name="sunny-outline" size={44} color="#A8C4A4" />
          <View style={styles.weatherPillDark}>
            <Text style={styles.weatherPillDarkText}>18° · Light jacket</Text>
          </View>
        </View>
      </Animated.View>
    </View>
  );
}

function PageDot({
  index,
  scrollX,
  pageWidth,
}: {
  index: number;
  scrollX: SharedValue<number>;
  pageWidth: number;
}) {
  const dotStyle = useAnimatedStyle(() => {
    const progress = pageWidth > 0 ? scrollX.value / pageWidth : 0;
    const distance = Math.abs(progress - index);
    const active = interpolate(distance, [0, 1], [1, 0], Extrapolation.CLAMP);

    const inactiveColor = interpolateColor(
      progress,
      [0, 1, 2],
      ["#D5CEC2", "#BCCBB8", "#3B3934"]
    );
    const color = interpolateColor(active, [0, 1], [inactiveColor, "#6D3BC9"]);

    return {
      width: interpolate(active, [0, 1], [8, 24], Extrapolation.CLAMP),
      backgroundColor: color,
    };
  });

  return <Animated.View style={[styles.dot, dotStyle]} />;
}

export default function WalkthroughScreen() {
  const { width: pageWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { completeWalkthrough } = useWalkthrough();

  const scrollRef = useRef<ComponentRef<typeof Animated.ScrollView>>(null);
  const [currentPage, setCurrentPage] = useState(0);
  const [isFinishing, setIsFinishing] = useState(false);

  const scrollX = useSharedValue(0);

  const onScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollX.value = event.contentOffset.x;
    },
    onMomentumEnd: (event) => {
      const idx =
        pageWidth > 0 ? Math.round(event.contentOffset.x / pageWidth) : 0;
      runOnJS(setCurrentPage)(Math.max(0, Math.min(2, idx)));
    },
  });

  const handleMomentumScrollEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (pageWidth <= 0) return;
      const idx = Math.round(event.nativeEvent.contentOffset.x / pageWidth);
      setCurrentPage(Math.max(0, Math.min(2, idx)));
    },
    [pageWidth]
  );

  const finishWalkthrough = useCallback(async () => {
    if (isFinishing) return;
    setIsFinishing(true);
    await completeWalkthrough();
    router.replace("/auth");
  }, [completeWalkthrough, isFinishing]);

  const handleNext = useCallback(() => {
    if (currentPage < 2) {
      const nextIndex = currentPage + 1;
      setCurrentPage(nextIndex);
      scrollRef.current?.scrollTo({
        x: nextIndex * pageWidth,
        animated: true,
      });
      return;
    }
    void finishWalkthrough();
  }, [currentPage, finishWalkthrough, pageWidth]);

  const containerBgStyle = useAnimatedStyle(() => {
    const backgroundColor =
      pageWidth > 0
        ? interpolateColor(
            scrollX.value,
            [0, pageWidth, pageWidth * 2],
            [...PAGE_BACKGROUNDS]
          )
        : PAGE_BACKGROUNDS[0];
    return { backgroundColor };
  });

  const nextButtonStyle = useAnimatedStyle(() => {
    const progress = pageWidth > 0 ? scrollX.value / pageWidth : 0;
    return {
      backgroundColor: interpolateColor(
        progress,
        [0, 1, 2],
        ["#6D3BC9", "#6D3BC9", "#7E52DB"]
      ),
    };
  });

  return (
    <Animated.View style={[styles.container, containerBgStyle]}>
      <StatusBar style={currentPage === 2 ? "light" : "dark"} />

      {/* 3 Full-screen swipeable pages */}
      <Animated.ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        bounces={false}
        overScrollMode="never"
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={onScroll}
        onMomentumScrollEnd={handleMomentumScrollEnd}
        style={[styles.pager, { paddingTop: Math.max(insets.top, 16) }]}
      >
        {/* Page 1: YOUR CLOSET */}
        <View style={[styles.page, { width: pageWidth }]}>
          <ClosetPageVisual />

          <View style={styles.copyBlock}>
            <Text style={[styles.eyebrow, { color: "#3F5B4A" }]}>
              YOUR CLOSET
            </Text>
            <Text style={[styles.headline, { color: "#25202E" }]}>
              Every piece you own, in one place.
            </Text>
            <Text style={[styles.subtitle, { color: "#6B6475" }]}>
              Snap it once. Find it in seconds.
            </Text>
          </View>
        </View>

        {/* Page 2: OUTFITS */}
        <View style={[styles.page, { width: pageWidth }]}>
          <OutfitsPageVisual scrollX={scrollX} pageWidth={pageWidth} />

          <View style={styles.copyBlock}>
            <Text style={[styles.eyebrow, { color: "#3F5B4A" }]}>OUTFITS</Text>
            <Text style={[styles.headline, { color: "#25202E" }]}>
              Mix pieces into looks you love.
            </Text>
            <Text style={[styles.subtitle, { color: "#6B6475" }]}>
              Save favorites. Wear them again.
            </Text>
          </View>
        </View>

        {/* Page 3: EVERY DAY */}
        <View style={[styles.page, { width: pageWidth }]}>
          <EverydayPageVisual scrollX={scrollX} pageWidth={pageWidth} />

          <View style={styles.copyBlock}>
            <Text style={[styles.eyebrow, { color: "#A8C4A4" }]}>
              EVERY DAY
            </Text>
            <Text style={[styles.headline, { color: "#FDFBF7" }]}>
              Dress for your day.
            </Text>
            <Text style={[styles.subtitle, { color: "#AEA6B8" }]}>
              Outfit ideas that fit the weather. Coming soon.
            </Text>
          </View>
        </View>
      </Animated.ScrollView>

      {/* Bottom Dots + Round Purple Arrow Button */}
      <View
        style={[
          styles.footer,
          { paddingBottom: Math.max(insets.bottom, 20) + 12 },
        ]}
      >
        <View style={styles.dotsRow}>
          {[0, 1, 2].map((index) => (
            <PageDot
              key={index}
              index={index}
              scrollX={scrollX}
              pageWidth={pageWidth}
            />
          ))}
        </View>

        <Pressable
          onPress={handleNext}
          disabled={isFinishing}
          accessibilityRole="button"
          accessibilityLabel={
            currentPage === 2 ? "Continue to sign in" : "Next slide"
          }
          style={({ pressed }) => [pressed && styles.nextPressed]}
        >
          <Animated.View style={[styles.nextButton, nextButtonStyle]}>
            <Ionicons name="arrow-forward" size={24} color="#FDFBF7" />
          </Animated.View>
        </Pressable>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  pager: {
    flex: 1,
  },
  page: {
    flex: 1,
    justifyContent: "space-between",
    paddingBottom: 24,
  },
  closetStage: {
    flex: 1,
    justifyContent: "flex-start",
    paddingTop: 26,
    overflow: "hidden",
  },
  brassRailBar: {
    width: "100%",
    height: 7,
    justifyContent: "center",
  },
  brassHighlight: {
    height: 2,
    backgroundColor: "#E8CB7D",
  },
  brassCore: {
    height: 3,
    backgroundColor: "#C59A45",
  },
  brassShadow: {
    height: 2,
    backgroundColor: "#8E6923",
  },
  hangersRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-evenly",
    marginTop: -6,
    paddingHorizontal: 8,
  },
  hangerUnit: {
    alignItems: "center",
  },
  hookNeck: {
    width: 14,
    height: 15,
    borderTopWidth: 2.5,
    borderLeftWidth: 2.5,
    borderRightWidth: 2.5,
    borderColor: "#B78F43",
    borderTopLeftRadius: 7,
    borderTopRightRadius: 7,
  },
  hangerShoulders: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    width: 44,
    height: 14,
    marginTop: -2,
  },
  hangerShoulderLeft: {
    width: 24,
    height: 2,
    backgroundColor: "#B78F43",
    transform: [{ rotate: "-26deg" }, { translateX: 2 }],
  },
  hangerShoulderRight: {
    width: 24,
    height: 2,
    backgroundColor: "#B78F43",
    transform: [{ rotate: "26deg" }, { translateX: -2 }],
  },
  garmentShape: {
    borderRadius: RADIUS.sharp,
    marginTop: -1,
  },
  centerVisualStage: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
  },
  outfitShowcaseCard: {
    width: 214,
    borderRadius: RADIUS.sharp,
    backgroundColor: "#FDFBF7",
    borderWidth: 1,
    borderColor: "#D6E0D3",
    paddingHorizontal: 20,
    paddingVertical: 20,
    alignItems: "center",
    gap: 16,
  },
  outfitShowcaseTitle: {
    alignSelf: "flex-start",
    fontSize: 15,
    fontWeight: "600",
    color: "#3F5B4A",
  },
  outfitPiecesStack: {
    alignItems: "center",
    gap: 10,
    width: "100%",
  },
  pieceTop: {
    width: 112,
    height: 52,
    borderRadius: RADIUS.sharp,
    backgroundColor: "#D8CEBD",
  },
  pieceBottom: {
    width: 92,
    height: 66,
    borderRadius: RADIUS.sharp,
    backgroundColor: "#5B7DB1",
  },
  pieceShoes: {
    width: 76,
    height: 28,
    borderRadius: RADIUS.sharp,
    backgroundColor: "#96B591",
  },
  sageGlowStage: {
    width: 240,
    height: 240,
    alignItems: "center",
    justifyContent: "center",
  },
  everydayContent: {
    alignItems: "center",
    gap: 18,
  },
  weatherPillDark: {
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: RADIUS.sharp,
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    borderWidth: 1,
    borderColor: "rgba(168, 196, 164, 0.25)",
  },
  weatherPillDarkText: {
    color: "#FDFBF7",
    fontSize: 15,
    fontWeight: "600",
  },
  copyBlock: {
    paddingHorizontal: 28,
    gap: 10,
  },
  eyebrow: {
    fontSize: 12.5,
    fontWeight: "700",
    letterSpacing: 1.5,
  },
  headline: {
    fontFamily: SERIF_FONT,
    fontSize: 33,
    lineHeight: 40,
    fontWeight: "600",
  },
  subtitle: {
    fontSize: 16,
    lineHeight: 23,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 28,
    paddingTop: 8,
  },
  dotsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  dot: {
    height: 8,
    borderRadius: RADIUS.pill,
  },
  nextButton: {
    width: 56,
    height: 56,
    borderRadius: RADIUS.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  nextPressed: {
    opacity: 0.86,
    transform: [{ scale: 0.96 }],
  },
});
