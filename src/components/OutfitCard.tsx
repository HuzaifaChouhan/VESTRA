import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import {
  CATEGORY_ICONS,
  ITEM_IMAGE_BG,
  ITEM_IMAGE_BORDER,
} from "@/constants/itemOptions";
import { RADIUS } from "@/constants/radius";
import type { Outfit, WardrobeItem } from "@/constants/wardrobe";
import { useOutfits } from "@/outfits/OutfitsProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { useWardrobe } from "@/wardrobe/WardrobeProvider";
import { FadeInImage } from "./Skeleton";

function formatRelativeCreated(iso?: string): string | null {
  if (!iso) return null;
  const created = new Date(iso);
  if (Number.isNaN(created.getTime())) return null;

  const now = new Date();
  const createdDay = new Date(
    created.getFullYear(),
    created.getMonth(),
    created.getDate()
  ).getTime();
  const todayDay = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  ).getTime();

  const diffDays = Math.round((todayDay - createdDay) / 86_400_000);
  if (diffDays <= 0) return "Created today";
  if (diffDays === 1) return "Created yesterday";
  return `Created ${diffDays}d ago`;
}

function PieceTile({
  item,
  iconSize,
}: {
  item: WardrobeItem;
  iconSize: number;
}) {
  const { colors } = useTheme();
  const [imageLoaded, setImageLoaded] = useState(false);
  const showLoadedSurface = Boolean(item.imageUri && imageLoaded);

  return (
    <View
      style={[
        styles.tile,
        showLoadedSurface
          ? {
              backgroundColor: ITEM_IMAGE_BG,
              borderWidth: 1,
              borderColor: ITEM_IMAGE_BORDER,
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
                size={iconSize}
                color={colors.textMuted}
              />
            </View>
          }
        />
      ) : (
        <Ionicons
          name={CATEGORY_ICONS[item.category]}
          size={iconSize}
          color={colors.textMuted}
        />
      )}
    </View>
  );
}

function PieceCollage({
  items,
  featured,
}: {
  items: WardrobeItem[];
  featured: boolean;
}) {
  const { colors } = useTheme();
  const preview = items.slice(0, 4);
  const iconSize = featured ? 22 : 19;

  if (preview.length === 0) {
    return (
      <View style={styles.emptyTiles}>
        <Ionicons name="albums-outline" size={28} color={colors.textMuted} />
      </View>
    );
  }

  if (preview.length >= 4) {
    return (
      <View style={styles.gridWrap}>
        <View style={styles.gridRow}>
          <PieceTile item={preview[0]} iconSize={iconSize} />
          <PieceTile item={preview[1]} iconSize={iconSize} />
        </View>
        <View style={styles.gridRow}>
          <PieceTile item={preview[2]} iconSize={iconSize} />
          <PieceTile item={preview[3]} iconSize={iconSize} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.rowWrap}>
      {preview.map((item) => (
        <PieceTile key={item.id} item={item} iconSize={iconSize} />
      ))}
    </View>
  );
}

export function OutfitCard({
  outfit,
  width,
  featured = false,
}: {
  outfit: Outfit;
  width: number;
  featured?: boolean;
}) {
  const { colors, isDark } = useTheme();
  const { items: allItems } = useWardrobe();
  const { toggleFavorite } = useOutfits();

  const items = outfit.itemIds
    .map((id) => allItems.find((item) => item.id === id))
    .filter((item) => item !== undefined);

  const isFavorite = Boolean(outfit.isFavorite);
  const createdLabel = formatRelativeCreated(outfit.createdAt);

  const cardBackground = featured
    ? isDark
      ? "rgba(160, 116, 245, 0.14)"
      : colors.glassActive
    : colors.surface;
  const cardBorder = featured
    ? isDark
      ? "rgba(160, 116, 245, 0.30)"
      : "rgba(109, 59, 201, 0.18)"
    : colors.border;

  function openDetail() {
    router.push({
      pathname: "/outfit/[id]",
      params: { id: outfit.id },
    });
  }

  return (
    <Pressable
      onPress={openDetail}
      accessibilityRole="button"
      accessibilityLabel={`${outfit.name}, ${outfit.occasion}, ${items.length} ${items.length === 1 ? "item" : "items"}`}
      style={({ pressed }) => [
        styles.card,
        { width, backgroundColor: cardBackground, borderColor: cardBorder },
        pressed && styles.pressed,
      ]}
    >
      <View
        style={[
          featured ? styles.featuredPreviewWrap : styles.compactPreviewWrap,
          !featured && { backgroundColor: colors.surfaceAlt },
        ]}
      >
        {featured ? (
          <View style={styles.featuredStack}>
            <View
              style={[
                styles.featuredBackSheet,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            />
            <View
              style={[
                styles.featuredFrontFrame,
                {
                  backgroundColor: colors.surfaceAlt,
                  borderColor: colors.surface,
                },
              ]}
            >
              <PieceCollage items={items} featured />
            </View>
          </View>
        ) : (
          <PieceCollage items={items} featured={false} />
        )}

        <Pressable
          onPress={(e) => {
            e.stopPropagation();
            void toggleFavorite(outfit.id);
          }}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={
            isFavorite
              ? `Remove ${outfit.name} from favorites`
              : `Favorite ${outfit.name}`
          }
          accessibilityState={{ selected: isFavorite }}
          style={({ pressed }) => [
            styles.heartButton,
            {
              backgroundColor: isDark
                ? "rgba(30, 26, 30, 0.82)"
                : "rgba(253, 251, 247, 0.92)",
              borderColor: colors.border,
            },
            pressed && styles.heartPressed,
          ]}
        >
          <Ionicons
            name={isFavorite ? "heart" : "heart-outline"}
            size={15}
            color={isFavorite ? "#EE5D6C" : colors.textMuted}
          />
        </Pressable>
      </View>

      <View style={styles.info}>
        <Text
          style={[
            styles.name,
            featured && styles.featuredName,
            { color: colors.text },
          ]}
          numberOfLines={1}
        >
          {outfit.name}
        </Text>
        <Text style={[styles.meta, { color: colors.textMuted }]} numberOfLines={1}>
          {outfit.occasion}
        </Text>
        <Text style={[styles.meta, { color: colors.textMuted }]} numberOfLines={1}>
          {items.length} {items.length === 1 ? "item" : "items"}
        </Text>
        {createdLabel ? (
          <Text
            style={[styles.createdText, { color: colors.textMuted }]}
            numberOfLines={1}
          >
            {createdLabel}
          </Text>
        ) : null}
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
    opacity: 0.86,
    transform: [{ scale: 0.98 }],
  },
  compactPreviewWrap: {
    height: 116,
  },
  featuredPreviewWrap: {
    height: 166,
    padding: 10,
  },
  featuredStack: {
    flex: 1,
    position: "relative",
  },
  featuredBackSheet: {
    position: "absolute",
    top: 3,
    left: 4,
    right: 4,
    bottom: 3,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    transform: [{ rotate: "3deg" }],
  },
  featuredFrontFrame: {
    flex: 1,
    borderRadius: RADIUS.sharp,
    borderWidth: 2,
    overflow: "hidden",
    transform: [{ rotate: "-1.5deg" }],
  },
  rowWrap: {
    flex: 1,
    flexDirection: "row",
    gap: 2,
  },
  gridWrap: {
    flex: 1,
    gap: 2,
  },
  gridRow: {
    flex: 1,
    flexDirection: "row",
    gap: 2,
  },
  tile: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  tileImagePad: {
    padding: 3,
  },
  fallbackCenter: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyTiles: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  heartButton: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 28,
    height: 28,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  heartPressed: {
    transform: [{ scale: 0.9 }],
  },
  info: {
    padding: 12,
    gap: 2,
  },
  name: {
    fontSize: 14,
    fontWeight: "700",
  },
  featuredName: {
    fontSize: 15,
    fontWeight: "800",
  },
  meta: {
    fontSize: 12,
  },
  createdText: {
    fontSize: 11.5,
    marginTop: 1,
  },
});
