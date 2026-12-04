import { Ionicons } from "@expo/vector-icons";
import { Image, StyleSheet, Text, View } from "react-native";

import type { Category, WardrobeItem } from "@/data/sampleItems";
import { useTheme } from "@/theme/ThemeProvider";

const CATEGORY_ICONS: Record<Category, React.ComponentProps<typeof Ionicons>["name"]> = {
  Tops: "shirt-outline",
  Bottoms: "swap-vertical-outline",
  Outerwear: "snow-outline",
  Shoes: "footsteps-outline",
  Accessories: "bag-handle-outline",
};

export function ItemCard({ item, width }: { item: WardrobeItem; width: number }) {
  const { colors } = useTheme();

  return (
    <View
      style={[
        styles.card,
        { width, backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <View style={[styles.tile, { backgroundColor: item.color }]}>
        {item.imageUri ? (
          <Image
            source={{ uri: item.imageUri }}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
          />
        ) : (
          <Ionicons
            name={CATEGORY_ICONS[item.category]}
            size={40}
            color="rgba(0,0,0,0.35)"
          />
        )}
      </View>
      <View style={styles.info}>
        <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
          {item.name}
        </Text>
        <Text style={[styles.meta, { color: colors.textMuted }]} numberOfLines={1}>
          {item.category} · {item.colorName}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: "hidden",
  },
  tile: {
    height: 140,
    alignItems: "center",
    justifyContent: "center",
  },
  info: { padding: 12, gap: 2 },
  name: { fontSize: 14, fontWeight: "700" },
  meta: { fontSize: 12 },
});