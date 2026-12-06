import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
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
import { WardrobeRefreshIndicator } from "@/components/WardrobeRefreshIndicator";
import { useWardrobeRefresh } from "@/hooks/useWardrobeRefresh";
import { useOutfits } from "@/outfits/OutfitsProvider";
import { useTabBarSpace } from "@/theme/layout";
import { useTheme } from "@/theme/ThemeProvider";
import { useWardrobe } from "@/wardrobe/WardrobeProvider";

const PADDING = 16;
const GAP = 12;
const FAVORITES_FILTER = "Favorites";

export default function OutfitsScreen() {
  const { colors } = useTheme();
  const tabBarSpace = useTabBarSpace();
  const { width: screenWidth } = useWindowDimensions();
  const { outfits, isLoading, error, refreshOutfits } = useOutfits();
  const { refreshItems } = useWardrobe();
  const refresh = useWardrobeRefresh(async () => {
    await Promise.all([refreshOutfits(), refreshItems()]);
  });

  const [occasion, setOccasion] = useState("All");

  const cardWidth = (screenWidth - PADDING * 2 - GAP) / 2;

  // Build the chip list from the data, so new occasions appear automatically.
  const occasions = useMemo(() => {
    const unique = Array.from(new Set(outfits.map((o) => o.occasion)));
    return ["All", FAVORITES_FILTER, ...unique.filter((o) => o !== FAVORITES_FILTER)];
  }, [outfits]);

  const activeOccasion = occasions.includes(occasion) ? occasion : "All";

  const visibleOutfits = useMemo(() => {
    if (activeOccasion === "All") return outfits;
    if (activeOccasion === FAVORITES_FILTER) {
      return outfits.filter((o) => Boolean(o.isFavorite));
    }
    return outfits.filter((o) => o.occasion === activeOccasion);
  }, [outfits, activeOccasion]);

  const header = (
    <View style={styles.header}>
      <Pressable
        onPress={() => router.push("/create-outfit")}
        accessibilityRole="button"
        style={({ pressed }) => [
          styles.createButton,
          { backgroundColor: colors.primary },
          pressed && styles.pressed,
        ]}
      >
        <Ionicons name="add-circle-outline" size={20} color={colors.onPrimary} />
        <Text style={[styles.createButtonText, { color: colors.onPrimary }]}>
          Create outfit
        </Text>
      </Pressable>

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
          const active = o === activeOccasion;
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
    <View
      style={[styles.container, { backgroundColor: colors.background }]}
      {...refresh.containerProps}
    >
      <WardrobeRefreshIndicator
        isRefreshing={refresh.isRefreshing}
        isPulling={refresh.isPulling}
        isArmed={refresh.isArmed}
        pullProgress={refresh.pullProgress}
        accessibilityLabel="Refreshing outfits"
      />
      <FlatList
        data={visibleOutfits}
        keyExtractor={(outfit) => outfit.id}
        numColumns={2}
        ListHeaderComponent={header}
        columnWrapperStyle={styles.row}
        contentContainerStyle={[styles.content, { paddingBottom: tabBarSpace }]}
        showsVerticalScrollIndicator={false}
        {...refresh.scrollProps}
        renderItem={({ item, index }) => (
          <FadeInUp delay={Math.min(index, 8) * 50}>
            <OutfitCard outfit={item} width={cardWidth} />
          </FadeInUp>
        )}
        ListEmptyComponent={
          isLoading ? (
            <View style={styles.empty}>
              <ActivityIndicator color={colors.primary} />
              <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                Loading your outfits...
              </Text>
            </View>
          ) : error ? (
            <View style={styles.empty}>
              <Ionicons name="cloud-offline-outline" size={40} color={colors.danger} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                Could not load outfits
              </Text>
              <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                {error}
              </Text>
              <Pressable
                onPress={() => void refreshOutfits()}
                style={[styles.retryButton, { backgroundColor: colors.primary }]}
              >
                <Text style={[styles.retryText, { color: colors.onPrimary }]}>
                  Retry
                </Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.empty}>
              <Ionicons
                name={activeOccasion === FAVORITES_FILTER ? "heart-outline" : "albums-outline"}
                size={40}
                color={colors.textMuted}
              />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                {activeOccasion === FAVORITES_FILTER
                  ? "No favorite outfits yet"
                  : "No outfits yet"}
              </Text>
              <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                {activeOccasion === FAVORITES_FILTER
                  ? "Tap the heart on any outfit to save it here."
                  : "Outfits you create will show up here."}
              </Text>
            </View>
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingHorizontal: PADDING },
  header: { paddingTop: 12, gap: 12, marginBottom: 4 },
  createButton: {
    height: 48,
    borderRadius: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  createButtonText: { fontSize: 15, fontWeight: "700" },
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
  empty: { alignItems: "center", paddingTop: 60, gap: 6, paddingHorizontal: 24 },
  emptyTitle: { fontSize: 16, fontWeight: "700" },
  emptyText: { fontSize: 13, textAlign: "center" },
  retryButton: {
    marginTop: 8,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
  },
  retryText: { fontSize: 14, fontWeight: "700" },
});