import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { router, usePathname } from "expo-router";
import type { ComponentRef, RefObject } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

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

export function GlassTabBar({ targetRef }: { targetRef: RefObject<ComponentRef<typeof View> | null> }) {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();

  function renderTab(tab: Tab) {
    const isActive =
      tab.href === "/" ? pathname === "/" : pathname.startsWith(tab.href);
    const tint = isActive ? colors.primary : colors.textMuted;

    return (
      <Pressable
        key={tab.href}
        onPress={() => router.navigate(tab.href)}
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

  return (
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
        <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.glass }]} />

        {LEFT_TABS.map(renderTab)}
        <View style={styles.slot} />
        {RIGHT_TABS.map(renderTab)}
      </View>

      <View pointerEvents="box-none" style={styles.addWrap}>
        <Pressable
          onPress={() => router.push("/add-item")}
          accessibilityRole="button"
          accessibilityLabel="Add item"
          style={({ pressed }) => [
            styles.addButton,
            { backgroundColor: colors.primary, borderColor: colors.background },
            pressed && styles.addPressed,
          ]}
        >
          <Ionicons name="add" size={32} color={colors.onPrimary} />
        </Pressable>
      </View>
    </View>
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
    borderRadius: 28,
    borderWidth: 1,
    overflow: "hidden",
    flexDirection: "row",
  },
  item: {
    flex: 1,
    margin: 4,
    borderRadius: 18,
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
    borderRadius: ADD_BUTTON_SIZE / 2,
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
});