import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { router, usePathname } from "expo-router";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentRef,
  type RefObject,
} from "react";
import {
  Animated,
  BackHandler,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { RADIUS } from "@/constants/radius";
import {
  ADD_BUTTON_RAISE,
  ADD_BUTTON_SIZE,
  TAB_BAR_GAP,
  TAB_BAR_HEIGHT,
} from "@/theme/layout";
import { useTheme } from "@/theme/ThemeProvider";

const TABS = [
  { href: "/", label: "Home", icon: "home", iconOutline: "home-outline" },
  { href: "/outfits", label: "Outfits", icon: "albums", iconOutline: "albums-outline" },
  { href: "/wardrobe", label: "Wardrobe", icon: "shirt", iconOutline: "shirt-outline" },
  { href: "/profile", label: "Profile", icon: "person", iconOutline: "person-outline" },
] as const;

type Tab = (typeof TABS)[number];

const LEFT_TABS = TABS.slice(0, 2);
const RIGHT_TABS = TABS.slice(2);

type QuickAction = {
  key: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  route?: "/add-item" | "/create-outfit";
  comingSoon?: boolean;
};

const QUICK_ACTIONS: readonly QuickAction[] = [
  {
    key: "add-item",
    label: "Add item",
    icon: "shirt-outline",
    route: "/add-item",
  },
  {
    key: "create-outfit",
    label: "Create outfit",
    icon: "albums-outline",
    route: "/create-outfit",
  },
  {
    key: "ai-suggest",
    label: "Suggest outfit with AI",
    icon: "sparkles-outline",
    comingSoon: true,
  },
];

const OPEN_DURATION = 260;
const STAGGER_MS = 55;
const CLOSE_DURATION = 190;

export function GlassTabBar({
  targetRef,
}: {
  targetRef: RefObject<ComponentRef<typeof View> | null>;
}) {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();

  const [isOpen, setIsOpen] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  const isOpenRef = useRef(false);

  const scrimOpacity = useRef(new Animated.Value(0)).current;
  const buttonProgress = useRef(new Animated.Value(0)).current;
  const actionAnims = useRef(
    QUICK_ACTIONS.map(() => new Animated.Value(0))
  ).current;

  const closeMenu = useCallback(() => {
    if (!isOpenRef.current) return;
    isOpenRef.current = false;
    setIsOpen(false);

    Animated.parallel([
      Animated.timing(scrimOpacity, {
        toValue: 0,
        duration: CLOSE_DURATION,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(buttonProgress, {
        toValue: 0,
        duration: CLOSE_DURATION + 30,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      ...actionAnims.map((anim) =>
        Animated.timing(anim, {
          toValue: 0,
          duration: CLOSE_DURATION - 30,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        })
      ),
    ]).start(({ finished }) => {
      if (finished && !isOpenRef.current) {
        setIsMounted(false);
      }
    });
  }, [actionAnims, buttonProgress, scrimOpacity]);

  const openMenu = useCallback(() => {
    if (isOpenRef.current) return;
    isOpenRef.current = true;
    setIsMounted(true);
    setIsOpen(true);

    // Fan upward sequentially from bottom item (closest to "+") to top.
    const lastIndex = actionAnims.length - 1;

    Animated.parallel([
      Animated.timing(scrimOpacity, {
        toValue: 1,
        duration: 240,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(buttonProgress, {
        toValue: 1,
        duration: OPEN_DURATION,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      ...actionAnims.map((anim, index) =>
        Animated.timing(anim, {
          toValue: 1,
          duration: OPEN_DURATION,
          delay: (lastIndex - index) * STAGGER_MS,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        })
      ),
    ]).start();
  }, [actionAnims, buttonProgress, scrimOpacity]);

  const toggleMenu = useCallback(() => {
    if (isOpenRef.current) {
      closeMenu();
    } else {
      openMenu();
    }
  }, [closeMenu, openMenu]);

  // Dismiss on Android hardware back button while the menu is open.
  useEffect(() => {
    if (!isOpen) return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      closeMenu();
      return true;
    });
    return () => subscription.remove();
  }, [isOpen, closeMenu]);

  // Dismiss on Escape on web.
  useEffect(() => {
    if (Platform.OS !== "web" || !isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeMenu();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, closeMenu]);

  // Close if route changes while open.
  useEffect(() => {
    if (isOpenRef.current) {
      closeMenu();
    }
  }, [pathname, closeMenu]);

  function handleActionPress(action: QuickAction) {
    if (action.comingSoon || !action.route) return;
    closeMenu();
    router.push(action.route);
  }

  function renderTab(tab: Tab) {
    const isActive =
      tab.href === "/" ? pathname === "/" : pathname.startsWith(tab.href);
    const tint = isActive ? colors.primary : colors.textMuted;

    return (
      <Pressable
        key={tab.href}
        onPress={() => {
          if (isOpenRef.current) closeMenu();
          router.navigate(tab.href);
        }}
        accessibilityRole="button"
        accessibilityLabel={tab.label}
        accessibilityState={{ selected: isActive }}
        style={({ pressed }) => [
          styles.item,
          isActive && { backgroundColor: colors.glassActive },
          pressed && styles.pressed,
        ]}
      >
        <Ionicons
          name={isActive ? tab.icon : tab.iconOutline}
          size={22}
          color={tint}
        />
        <Text style={[styles.label, { color: tint }]} numberOfLines={1}>
          {tab.label}
        </Text>
      </Pressable>
    );
  }

  const iconRotate = buttonProgress.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "135deg"],
  });

  const menuBottom =
    insets.bottom + TAB_BAR_GAP + TAB_BAR_HEIGHT + ADD_BUTTON_RAISE + 16;

  return (
    <>
      {isMounted && (
        <View
          pointerEvents={isOpen ? "box-none" : "none"}
          style={StyleSheet.absoluteFill}
        >
          <Animated.View
            pointerEvents={isOpen ? "auto" : "none"}
            style={[
              StyleSheet.absoluteFill,
              {
                opacity: scrimOpacity,
                backgroundImage: colors.menuScrimGradient,
              },
            ]}
          >
            <Pressable
              onPress={closeMenu}
              accessibilityRole="button"
              accessibilityLabel="Close quick actions"
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>

          <View
            pointerEvents="box-none"
            style={[styles.menuContainer, { bottom: menuBottom }]}
          >
            <View pointerEvents="box-none" style={styles.menuStack}>
              {QUICK_ACTIONS.map((action, index) => {
                const anim = actionAnims[index];
                const isDisabled = Boolean(action.comingSoon);

                return (
                  <Animated.View
                    key={action.key}
                    style={{
                      opacity: anim,
                      transform: [
                        {
                          translateY: anim.interpolate({
                            inputRange: [0, 1],
                            outputRange: [22, 0],
                          }),
                        },
                        {
                          scale: anim.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0.94, 1],
                          }),
                        },
                      ],
                    }}
                  >
                    <Pressable
                      onPress={() => handleActionPress(action)}
                      disabled={isDisabled}
                      accessibilityRole="button"
                      accessibilityLabel={
                        isDisabled
                          ? `${action.label}, coming soon`
                          : action.label
                      }
                      accessibilityState={{ disabled: isDisabled }}
                      style={({ pressed }) => [
                        styles.menuItem,
                        { opacity: isDisabled ? 0.62 : 1 },
                        pressed && !isDisabled && styles.menuItemPressed,
                      ]}
                    >
                      <Ionicons
                        name={action.icon}
                        size={21}
                        color={isDisabled ? colors.textMuted : colors.text}
                      />

                      <Text
                        style={[
                          styles.menuLabel,
                          { color: isDisabled ? colors.textMuted : colors.text },
                        ]}
                        numberOfLines={1}
                      >
                        {action.label}
                      </Text>

                      {isDisabled && (
                        <View
                          style={[
                            styles.soonBadge,
                            {
                              backgroundColor: colors.glassActive,
                              borderColor: colors.glassBorder,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.soonBadgeText,
                              { color: colors.primary },
                            ]}
                          >
                            Coming soon
                          </Text>
                        </View>
                      )}
                    </Pressable>
                  </Animated.View>
                );
              })}
            </View>
          </View>
        </View>
      )}

      <View
        pointerEvents="box-none"
        style={[styles.wrapper, { bottom: insets.bottom + TAB_BAR_GAP }]}
      >
        <View style={[styles.bar, { borderColor: colors.glassBorder }]}>
          <BlurView
            blurTarget={targetRef}
            blurMethod="dimezisBlurView"
            intensity={60}
            tint={isDark ? "dark" : "light"}
            style={StyleSheet.absoluteFill}
          />
          <View
            style={[StyleSheet.absoluteFill, { backgroundColor: colors.glass }]}
          />

          {LEFT_TABS.map(renderTab)}
          <View style={styles.slot} />
          {RIGHT_TABS.map(renderTab)}
        </View>

        <View pointerEvents="box-none" style={styles.addWrap}>
          <Pressable
            onPress={toggleMenu}
            accessibilityRole="button"
            accessibilityLabel={isOpen ? "Close quick actions" : "Open quick actions"}
            accessibilityState={{ expanded: isOpen }}
            style={({ pressed }) => [
              styles.addButton,
              { backgroundColor: colors.primary, borderColor: colors.background },
              pressed && styles.addPressed,
            ]}
          >
            <Animated.View style={{ transform: [{ rotate: iconRotate }] }}>
              <Ionicons name="add" size={32} color={colors.onPrimary} />
            </Animated.View>
          </Pressable>
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: "absolute",
    left: 20,
    right: 20,
    height: TAB_BAR_HEIGHT + ADD_BUTTON_RAISE,
  },
  bar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: TAB_BAR_HEIGHT,
    paddingHorizontal: 6,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    overflow: "hidden",
    flexDirection: "row",
  },
  item: {
    flex: 1,
    margin: 4,
    borderRadius: RADIUS.pill,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
  },
  pressed: { opacity: 0.7, transform: [{ scale: 0.97 }] },
  label: { fontSize: 11, fontWeight: "600" },
  slot: { width: ADD_BUTTON_SIZE },
  addWrap: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    alignItems: "center",
  },
  addButton: {
    width: ADD_BUTTON_SIZE,
    height: ADD_BUTTON_SIZE,
    borderRadius: RADIUS.pill,
    borderWidth: 4,
    alignItems: "center",
    justifyContent: "center",
    elevation: 6,
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  addPressed: { transform: [{ scale: 0.95 }] },
  menuContainer: {
    position: "absolute",
    left: 24,
    right: 24,
    alignItems: "center",
  },
  menuStack: {
    alignItems: "flex-start",
    gap: 10,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  menuItemPressed: {
    opacity: 0.65,
    transform: [{ scale: 0.97 }],
  },
  menuLabel: {
    fontSize: 16,
    fontWeight: "600",
  },
  soonBadge: {
    borderWidth: 1,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  soonBadgeText: {
    fontSize: 10,
    fontWeight: "700",
  },
});
