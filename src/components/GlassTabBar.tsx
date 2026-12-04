import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { router, usePathname } from "expo-router";
import type { RefObject } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { TAB_BAR_GAP, TAB_BAR_HEIGHT } from "@/theme/layout";
import { useTheme } from "@/theme/ThemeProvider";

const TABS = [
  { href: "/", label: "Wardrobe", icon: "shirt", iconOutline: "shirt-outline" },
  { href: "/outfits", label: "Outfits", icon: "albums", iconOutline: "albums-outline" },
  { href: "/assistant", label: "Assistant", icon: "sparkles", iconOutline: "sparkles-outline" },
  { href: "/profile", label: "Profile", icon: "person", iconOutline: "person-outline" },
] as const;

export function GlassTabBar({ targetRef }: { targetRef: RefObject<View | null> }) {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();

  return (
    <View
      style={[
        styles.bar,
        { bottom: insets.bottom + TAB_BAR_GAP, borderColor: colors.glassBorder },
      ]}
    >
      <BlurView
        blurTarget={targetRef}
        blurMethod="dimezisBlurView"
        intensity={60}
        tint={isDark ? "dark" : "light"}
        style={StyleSheet.absoluteFill}
      />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.glass }]} />

      {TABS.map((tab) => {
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
            <Text style={[styles.label, { color: tint }]}>{tab.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: "absolute",
    left: 20,
    right: 20,
    height: TAB_BAR_HEIGHT,
    paddingHorizontal: 6,
    borderRadius: 28,
    borderWidth: 1,
    overflow: "hidden",
    flexDirection: "row",
  },
  item: {
    flex: 1,
    margin: 6,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
  },
  pressed: { opacity: 0.7, transform: [{ scale: 0.97 }] },
  label: { fontSize: 11, fontWeight: "600" },
});