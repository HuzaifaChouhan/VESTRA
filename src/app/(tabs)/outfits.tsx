import { Ionicons } from "@expo/vector-icons";
import { useMemo, useState } from "react";
import {
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";

import { FadeInUp } from "@/components/FadeInUp";
import { OutfitCard } from "@/components/OutfitCard";
import { SAMPLE_OUTFITS } from "@/data/sampleOutfits";
import { useTabBarSpace } from "@/theme/layout";
import { useTheme } from "@/theme/ThemeProvider";

const PADDING = 16;
const GAP = 12;

export default function OutfitsScreen() {
  const { colors } = useTheme();
  const tabBarSpace = useTabBarSpace();
  const { width: screenWidth } = useWindowDimensions();

  const [occasion, setOccasion] = useState("All");

  const cardWidth = (screenWidth - PADDING * 2 - GAP) / 2;

  // Build the chip list from the data, so new occasions appear automatically.
  const occasions = useMemo(
    () => ["All", ...Array.from(new Set(SAMPLE_OUTFITS.map((o) => o.occasion)))],
    []
  );

  const visibleOutfits = useMemo(
    () =>
      occasion === "All"
        ? SAMPLE_OUTFITS
        : SAMPLE_OUTFITS.filter((o) => o.occasion === occasion),
    [occasion]
  );

  const header = (
    <View style={styles.header}>
      <Pressable
        onPress={() => Alert.alert("Coming soon", "AI outfit suggestions will live here.")}
        style={({ pressed }) => [
          styles.aiCard,
          { backgroundColor: colors.glassActive, borderColor: colors.primary },
          pressed && styles.pressed,
        ]}
      >
        <View style={[styles.aiIcon, { backgroundColor: colors.primary }]}>
          <Ionicons name="sparkles" size={20} color={colors.onPrimary} />
        </View>
        <View style={styles.aiText}>
          <Text style={[styles.aiTitle, { color: colors.text }]}>
            Suggest an outfit
          </Text>
          <Text style={[styles.aiSub, { color: colors.textMuted }]}>
            Let AI build one from clothes you own
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
      </Pressable>

      <FlatList
        horizontal
        showsHorizontalScrollIndicator={false}
        data={occasions}
        keyExtractor={(o) => o}
        contentContainerStyle={styles.chips}
        renderItem={({ item: o }) => {
          const active = o === occasion;
          return (
            <Pressable
              onPress={() => setOccasion(o)}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? colors.primary : colors.surface,
                  borderColor: active ? colors.primary : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  { color: active ? colors.onPrimary : colors.text },
                ]}
              >
                {o}
              </Text>
            </Pressable>
          );
        }}
      />

      <Text style={[styles.count, { color: colors.textMuted }]}>
        {visibleOutfits.length} {visibleOutfits.length === 1 ? "outfit" : "outfits"}
      </Text>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <FlatList
        data={visibleOutfits}
        keyExtractor={(outfit) => outfit.id}
        numColumns={2}
        ListHeaderComponent={header}
        columnWrapperStyle={styles.row}
        contentContainerStyle={[styles.content, { paddingBottom: tabBarSpace }]}
        showsVerticalScrollIndicator={false}
        renderItem={({ item, index }) => (
          <FadeInUp delay={Math.min(index, 8) * 50}>
            <OutfitCard outfit={item} width={cardWidth} />
          </FadeInUp>
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="albums-outline" size={40} color={colors.textMuted} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              No outfits yet
            </Text>
            <Text style={[styles.emptyText, { color: colors.textMuted }]}>
              Outfits you create will show up here.
            </Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingHorizontal: PADDING },
  header: { paddingTop: 12, gap: 12, marginBottom: 4 },
  aiCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
  },
  pressed: { opacity: 0.8, transform: [{ scale: 0.98 }] },
  aiIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  aiText: { flex: 1, gap: 2 },
  aiTitle: { fontSize: 15, fontWeight: "700" },
  aiSub: { fontSize: 12 },
  chips: { gap: 8 },
  chip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  chipText: { fontSize: 13, fontWeight: "600" },
  count: { fontSize: 12, marginBottom: 4 },
  row: { gap: GAP, marginBottom: GAP },
  empty: { alignItems: "center", paddingTop: 60, gap: 6 },
  emptyTitle: { fontSize: 16, fontWeight: "700" },
  emptyText: { fontSize: 13 },
});