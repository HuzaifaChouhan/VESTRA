import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";

import { FadeInUp } from "@/components/FadeInUp";
import { ItemCard } from "@/components/ItemCard";
import { WardrobeRefreshIndicator } from "@/components/WardrobeRefreshIndicator";
import { CATEGORIES, type Category } from "@/constants/wardrobe";
import { useWardrobeRefresh } from "@/hooks/useWardrobeRefresh";
import { useTabBarSpace } from "@/theme/layout";
import { useTheme } from "@/theme/ThemeProvider";
import { useWardrobe } from "@/wardrobe/WardrobeProvider";


const PADDING = 16;
const GAP = 12;

export default function WardrobeScreen() {
  const { colors } = useTheme();
  const tabBarSpace = useTabBarSpace();
  const { width: screenWidth } = useWindowDimensions();
  const { items, isLoading, error, refreshItems } = useWardrobe();
  const refresh = useWardrobeRefresh(refreshItems);

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<Category | "All">("All");

  const cardWidth = (screenWidth - PADDING * 2 - GAP) / 2;

  const visibleItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      const matchesCategory = category === "All" || item.category === category;
      const matchesQuery =
        q === "" ||
        item.name.toLowerCase().includes(q) ||
        item.colorName.toLowerCase().includes(q);
      return matchesCategory && matchesQuery;
    });
  }, [items, query, category]);

  const header = (
    <View style={styles.header}>
      <View
        style={[
          styles.search,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Ionicons name="search" size={18} color={colors.textMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search by name or color"
          placeholderTextColor={colors.textMuted}
          style={[styles.searchInput, { color: colors.text }]}
          autoCapitalize="none"
          autoCorrect={false}
        />
        {query.length > 0 && (
          <Pressable onPress={() => setQuery("")} hitSlop={8}>
            <Ionicons name="close-circle" size={18} color={colors.textMuted} />
          </Pressable>
        )}
      </View>

      <FlatList
        horizontal
        showsHorizontalScrollIndicator={false}
        data={["All", ...CATEGORIES] as (Category | "All")[]}
        keyExtractor={(c) => c}
        contentContainerStyle={styles.chips}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item: c }) => {
          const active = c === category;
          return (
            <Pressable
              onPress={() => setCategory(c)}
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
                {c}
              </Text>
            </Pressable>
          );
        }}
      />

      <Text style={[styles.count, { color: colors.textMuted }]}>
        {visibleItems.length} {visibleItems.length === 1 ? "item" : "items"}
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
      />
      <FlatList
        data={visibleItems}
        keyExtractor={(item) => item.id}
        numColumns={2}
        ListHeaderComponent={header}
        columnWrapperStyle={styles.row}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: tabBarSpace },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        {...refresh.scrollProps}
        renderItem={({ item, index }) => (
          <FadeInUp delay={Math.min(index, 8) * 50}>
            <ItemCard item={item} width={cardWidth} />
          </FadeInUp>
        )}
        ListEmptyComponent={
          isLoading ? (
            <View style={styles.empty}>
              <ActivityIndicator color={colors.primary} />
              <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                Loading your wardrobe...
              </Text>
            </View>
          ) : error ? (
            <View style={styles.empty}>
              <Ionicons name="cloud-offline-outline" size={40} color={colors.danger} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                Could not load wardrobe
              </Text>
              <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                {error}
              </Text>
              <Pressable
                onPress={() => void refreshItems()}
                style={[styles.retryButton, { backgroundColor: colors.primary }]}
              >
                <Text style={[styles.retryText, { color: colors.onPrimary }]}>
                  Retry
                </Text>
              </Pressable>
            </View>
          ) : items.length === 0 ? (
            <View style={styles.empty}>
              <Ionicons name="shirt-outline" size={40} color={colors.textMuted} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                Your wardrobe is empty
              </Text>
              <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                Add your first piece of clothing to get started.
              </Text>
              <Pressable
                onPress={() => router.push("/add-item")}
                style={[styles.retryButton, { backgroundColor: colors.primary }]}
              >
                <Text style={[styles.retryText, { color: colors.onPrimary }]}>
                  Add item
                </Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.empty}>
              <Ionicons name="shirt-outline" size={40} color={colors.textMuted} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                Nothing found
              </Text>
              <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                Try a different search or category.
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
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 46,
  },
  searchInput: { flex: 1, fontSize: 15 },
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