import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import {
  CATEGORY_ICONS,
  ITEM_IMAGE_BG,
  ITEM_IMAGE_BORDER,
  formatItemKindLabel,
  getItemDisplayColor,
} from "@/constants/itemOptions";
import { RADIUS } from "@/constants/radius";
import type { WardrobeItem } from "@/constants/wardrobe";
import { useTheme } from "@/theme/ThemeProvider";
import { useWardrobe } from "@/wardrobe/WardrobeProvider";
import { FadeInImage } from "./Skeleton";

type ItemCardProps = {
  item: WardrobeItem;
  width: number;
  onPress?: () => void;
};

export function ItemCard({ item, width, onPress }: ItemCardProps) {
  const { colors } = useTheme();
  const { toggleFavorite } = useWardrobe();
  const isFavorite = Boolean(item.isFavorite);
  const [imageLoaded, setImageLoaded] = useState(false);
  const showLoadedSurface = Boolean(item.imageUri && imageLoaded);

  function handlePress() {
    if (onPress) {
      onPress();
      return;
    }
    router.push({
      pathname: "/item/[id]",
      params: { id: item.id },
    });
  }

  const kindLabel = formatItemKindLabel(item);
  const displayColor = getItemDisplayColor(item);

  return (
    <Pressable
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel={`${item.name}, ${kindLabel}, ${item.colorName}`}
      style={({ pressed }) => [
        styles.card,
        { width, backgroundColor: colors.surface, borderColor: colors.border },
        pressed && styles.pressed,
      ]}
    >
      <View
        style={[
          styles.tile,
          showLoadedSurface
            ? {
                backgroundColor: ITEM_IMAGE_BG,
                borderBottomWidth: 1,
                borderBottomColor: ITEM_IMAGE_BORDER,
              }
            : { backgroundColor: colors.surfaceAlt },
        ]}
      >
        {item.imageUri ? (
          <FadeInImage
            uri={item.imageUri}
            resizeMode="contain"
            containerStyle={styles.tileImagePad}
            onLoadStateChange={setImageLoaded}
            fallback={
              <View style={styles.fallbackCenter}>
                <Ionicons
                  name={CATEGORY_ICONS[item.category]}
                  size={40}
                  color={colors.textMuted}
                />
              </View>
            }
          />
        ) : (
          <Ionicons
            name={CATEGORY_ICONS[item.category]}
            size={40}
            color={colors.textMuted}
          />
        )}

        <Pressable
          onPress={(e) => {
            e.stopPropagation();
            void toggleFavorite(item.id);
          }}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={
            isFavorite
              ? `Remove ${item.name} from favorites`
              : `Favorite ${item.name}`
          }
          accessibilityState={{ selected: isFavorite }}
          style={({ pressed }) => [
            styles.heartButton,
            pressed && styles.heartPressed,
          ]}
        >
          <Ionicons
            name={isFavorite ? "heart" : "heart-outline"}
            size={16}
            color={isFavorite ? "#EE5D6C" : "#FFFFFF"}
          />
        </Pressable>
      </View>
      <View style={styles.info}>
        <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
          {item.name}
        </Text>
        <View style={styles.metaRow}>
          <View
            style={[
              styles.colorDot,
              { backgroundColor: displayColor, borderColor: colors.border },
            ]}
          />
          <Text style={[styles.meta, { color: colors.textMuted }]} numberOfLines={1}>
            {kindLabel} · {item.colorName}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    overflow: "hidden",
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
  tile: {
    height: 140,
    alignItems: "center",
    justifyContent: "center",
  },
  tileImagePad: {
    padding: 8,
  },
  fallbackCenter: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  heartButton: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 30,
    height: 30,
    borderRadius: RADIUS.pill,
    backgroundColor: "rgba(0, 0, 0, 0.42)",
    alignItems: "center",
    justifyContent: "center",
  },
  heartPressed: {
    transform: [{ scale: 0.9 }],
  },
  info: { padding: 12, gap: 3 },
  name: { fontSize: 14, fontWeight: "700" },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  colorDot: { width: 8, height: 8, borderRadius: RADIUS.pill, borderWidth: 1 },
  meta: { flex: 1, fontSize: 12 },
});
