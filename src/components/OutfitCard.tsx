import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { CATEGORY_ICONS } from "@/constants/itemOptions";
import type { Outfit } from "@/constants/wardrobe";
import { useOutfits } from "@/outfits/OutfitsProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { useWardrobe } from "@/wardrobe/WardrobeProvider";
import { FadeInImage } from "./Skeleton";

export function OutfitCard({ outfit, width }: { outfit: Outfit; width: number }) {
  const { colors } = useTheme();
  const { items: allItems } = useWardrobe();
  const { toggleFavorite } = useOutfits();

  const items = outfit.itemIds
    .map((id) => allItems.find((item) => item.id === id))
    .filter((item) => item !== undefined);

  const isFavorite = Boolean(outfit.isFavorite);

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
      accessibilityLabel={`${outfit.name}, ${outfit.occasion}, ${items.length} pieces`}
      style={({ pressed }) => [
        styles.card,
        { width, backgroundColor: colors.surface, borderColor: colors.border },
        pressed && styles.pressed,
      ]}
    >
      <View style={[styles.tiles, { backgroundColor: colors.surfaceAlt }]}>
        {items.length > 0 ? (
          items.map((item) => (
            <View
              key={item.id}
              style={[styles.tile, { backgroundColor: item.color }]}
            >
              {item.imageUri ? (
                <FadeInImage
                  uri={item.imageUri}
                  resizeMode="cover"
                  fallback={
                    <View style={styles.fallbackCenter}>
                      <Ionicons
                        name={CATEGORY_ICONS[item.category]}
                        size={20}
                        color="rgba(0,0,0,0.32)"
                      />
                    </View>
                  }
                />
              ) : (
                <Ionicons
                  name={CATEGORY_ICONS[item.category]}
                  size={20}
                  color="rgba(0,0,0,0.32)"
                />
              )}
            </View>
          ))
        ) : (
          <View style={styles.emptyTiles}>
            <Ionicons name="albums-outline" size={28} color={colors.textMuted} />
          </View>
        )}

        <Pressable
          onPress={(e) => {
            e.stopPropagation();
            toggleFavorite(outfit.id);
          }}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={
            isFavorite ? `Remove ${outfit.name} from favorites` : `Favorite ${outfit.name}`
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
          {outfit.name}
        </Text>
        <Text style={[styles.meta, { color: colors.textMuted }]} numberOfLines={1}>
          {outfit.occasion} · {items.length} {items.length === 1 ? "piece" : "pieces"}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 18, borderWidth: 1, overflow: "hidden" },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  tiles: { flexDirection: "row", height: 110 },
  tile: { flex: 1, alignItems: "center", justifyContent: "center" },
  fallbackCenter: { flex: 1, alignItems: "center", justifyContent: "center" },
  emptyTiles: { flex: 1, alignItems: "center", justifyContent: "center" },
  heartButton: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "rgba(0, 0, 0, 0.42)",
    alignItems: "center",
    justifyContent: "center",
  },
  heartPressed: { transform: [{ scale: 0.9 }] },
  info: { padding: 12, gap: 2 },
  name: { fontSize: 14, fontWeight: "700" },
  meta: { fontSize: 12 },
});