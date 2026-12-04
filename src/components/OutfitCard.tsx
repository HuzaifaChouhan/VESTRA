import { StyleSheet, Text, View } from "react-native";

import type { Outfit } from "@/data/sampleOutfits";
import { useTheme } from "@/theme/ThemeProvider";
import { useWardrobe } from "@/wardrobe/WardrobeProvider";

export function OutfitCard({ outfit, width }: { outfit: Outfit; width: number }) {
  const { colors } = useTheme();
  const { items: allItems } = useWardrobe();

  const items = outfit.itemIds
    .map((id) => allItems.find((item) => item.id === id))
    .filter((item) => item !== undefined);

  return (
    <View
      style={[
        styles.card,
        { width, backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <View style={styles.tiles}>
        {items.map((item) => (
          <View
            key={item.id}
            style={[styles.tile, { backgroundColor: item.color }]}
          />
        ))}
      </View>
      <View style={styles.info}>
        <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
          {outfit.name}
        </Text>
        <Text style={[styles.meta, { color: colors.textMuted }]} numberOfLines={1}>
          {outfit.occasion} · {items.length} pieces
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 18, borderWidth: 1, overflow: "hidden" },
  tiles: { flexDirection: "row", height: 110 },
  tile: { flex: 1 },
  info: { padding: 12, gap: 2 },
  name: { fontSize: 14, fontWeight: "700" },
  meta: { fontSize: 12 },
});