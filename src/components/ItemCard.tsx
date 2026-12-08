import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { CATEGORY_ICONS } from "@/constants/itemOptions";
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

  return (
    <Pressable
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel={`${item.name}, ${item.category}, ${item.colorName}`}
      style={({ pressed }) => [
        styles.card,
        { width, backgroundColor: colors.surface, borderColor: colors.border },
        pressed && styles.pressed,
      ]}
    >
      <View style={[styles.tile, { backgroundColor: item.color }]}>
        {item.imageUri ? (
          <FadeInImage
            uri={item.imageUri}
            resizeMode="cover"
            fallback={
              <View style={styles.fallbackCenter}>
                <Ionicons
                  name={CATEGORY_ICONS[item.category]}
                  size={40}
                  color="rgba(0,0,0,0.35)"
                />
              </View>
            }
          />
        ) : (
          <Ionicons
            name={CATEGORY_ICONS[item.category]}
            size={40}
            color="rgba(0,0,0,0.35)"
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
        <Text style={[styles.meta, { color: colors.textMuted }]} numberOfLines={1}>
          {item.category} · {item.colorName}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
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
    borderRadius: 15,
    backgroundColor: "rgba(0, 0, 0, 0.42)",
    alignItems: "center",
    justifyContent: "center",
  },
  heartPressed: {
    transform: [{ scale: 0.9 }],
  },
  info: { padding: 12, gap: 2 },
  name: { fontSize: 14, fontWeight: "700" },
  meta: { fontSize: 12 },
});
