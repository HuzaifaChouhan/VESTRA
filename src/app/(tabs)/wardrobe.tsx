import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useCallback, useMemo, useRef, useState } from "react";
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { GestureDetector } from "react-native-gesture-handler";
import { useSharedValue } from "react-native-reanimated";

import { ItemCardSkeleton } from "@/components/CardSkeletons";
import { CLOSET_COLLAPSE_DELTA, ClosetRail } from "@/components/ClosetRail";
import { FadeInUp } from "@/components/FadeInUp";
import { ItemCard } from "@/components/ItemCard";
import {
  PullToRefresh,
  usePullToRefreshList,
} from "@/components/PullToRefresh";
import {
  Skeleton,
  SkeletonCrossfade,
  useDelayedLoading,
} from "@/components/Skeleton";
import type { ClosetRailCategory } from "@/constants/closetRail";
import { RADIUS } from "@/constants/radius";
import { formatCategoryLabel, type WardrobeItem } from "@/constants/wardrobe";
import { useTabBarSpace } from "@/theme/layout";
import { useTheme } from "@/theme/ThemeProvider";
import { useWardrobe } from "@/wardrobe/WardrobeProvider";

const PADDING = 16;
const GAP = 12;
const FAVORITES_TAB = "Favorites";

export default function WardrobeScreen() {
  const { colors } = useTheme();
  const { refreshItems } = useWardrobe();

  const handleRefresh = useCallback(async () => {
    const ok = await refreshItems();
    if (!ok) {
      throw new Error("Could not refresh wardrobe. Please try again.");
    }
  }, [refreshItems]);

  return (
    <PullToRefresh
      onRefresh={handleRefresh}
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <WardrobeContent />
    </PullToRefresh>
  );
}

function WardrobeContent() {
  const { colors } = useTheme();
  const tabBarSpace = useTabBarSpace();
  const { width: screenWidth } = useWindowDimensions();
  const { items, isLoading, error, refreshItems } = useWardrobe();
  const { listGesture, setScrollY } = usePullToRefreshList();

  const listRef = useRef<FlatList<WardrobeItem>>(null);
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] =
    useState<ClosetRailCategory>("All");

  const railScrollY = useSharedValue(0);
  const canCollapseRail = useSharedValue(false);
  const layoutHeightRef = useRef(0);
  const contentHeightRef = useRef(0);

  const cardWidth = (screenWidth - PADDING * 2 - GAP) / 2;

  const updateCanCollapse = useCallback(() => {
    canCollapseRail.value =
      contentHeightRef.current - layoutHeightRef.current >
      CLOSET_COLLAPSE_DELTA + 16;
  }, [canCollapseRail]);

  const queriedItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q === "") return items;
    return items.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.colorName.toLowerCase().includes(q) ||
        (item.type?.toLowerCase().includes(q) ?? false) ||
        (item.brand?.toLowerCase().includes(q) ?? false) ||
        item.style.some((s) => s.toLowerCase().includes(q)) ||
        item.season.some((s) => s.toLowerCase().includes(q)) ||
        formatCategoryLabel(item.category).toLowerCase().includes(q)
    );
  }, [items, query]);

  const filteredItems = useMemo(() => {
    if (selectedCategory === "All") return queriedItems;
    if (selectedCategory === FAVORITES_TAB) {
      return queriedItems.filter((item) => Boolean(item.isFavorite));
    }
    return queriedItems.filter((item) => item.category === selectedCategory);
  }, [queriedItems, selectedCategory]);

  const hasQuery = query.trim() !== "";
  const showLoading = isLoading && items.length === 0;
  const showSkeleton = useDelayedLoading(showLoading);

  function handleSelectCategory(nextCategory: ClosetRailCategory) {
    setSelectedCategory(nextCategory);
    railScrollY.value = 0;
    setScrollY(0);
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.fixedTop}>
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
              <Ionicons
                name="close-circle"
                size={18}
                color={colors.textMuted}
              />
            </Pressable>
          )}
        </View>
      </View>

      <View style={styles.railWrap}>
        <ClosetRail
          selectedCategory={selectedCategory}
          onSelectCategory={handleSelectCategory}
          scrollY={railScrollY}
          canCollapse={canCollapseRail}
        />
      </View>

      <SkeletonCrossfade
        fill
        isLoading={showLoading}
        showSkeleton={showSkeleton}
        accessibilityLabel="Loading wardrobe"
        skeleton={
          <View style={[styles.pageContent, { paddingBottom: tabBarSpace }]}>
            <Skeleton
              width={58}
              height={12}
              borderRadius={RADIUS.sharp}
              style={styles.countSkeleton}
            />
            {[0, 1, 2].map((rowIndex) => (
              <View key={rowIndex} style={[styles.row, styles.skeletonGridRow]}>
                <ItemCardSkeleton width={cardWidth} />
                <ItemCardSkeleton width={cardWidth} />
              </View>
            ))}
          </View>
        }
      >
        <GestureDetector gesture={listGesture}>
          <FlatList
            ref={listRef}
            data={filteredItems}
            keyExtractor={(item) => item.id}
            numColumns={2}
            nestedScrollEnabled
            overScrollMode="never"
            ListHeaderComponent={
              <Text style={[styles.count, { color: colors.textMuted }]}>
                {filteredItems.length}{" "}
                {filteredItems.length === 1 ? "item" : "items"}
              </Text>
            }
            columnWrapperStyle={styles.row}
            contentContainerStyle={[
              styles.pageContent,
              { paddingBottom: tabBarSpace },
            ]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            scrollEventThrottle={16}
            onLayout={(event) => {
              layoutHeightRef.current = event.nativeEvent.layout.height;
              updateCanCollapse();
            }}
            onContentSizeChange={(_w, h) => {
              contentHeightRef.current = h;
              updateCanCollapse();
            }}
            onScroll={(event) => {
              const y = event.nativeEvent.contentOffset.y;
              railScrollY.value = y;
              setScrollY(y);
            }}
            renderItem={({ item, index }) => (
              <FadeInUp delay={Math.min(index, 8) * 50}>
                <ItemCard item={item} width={cardWidth} />
              </FadeInUp>
            )}
            ListEmptyComponent={
              error ? (
                <View style={styles.empty}>
                  <Ionicons
                    name="cloud-offline-outline"
                    size={40}
                    color={colors.danger}
                  />
                  <Text style={[styles.emptyTitle, { color: colors.text }]}>
                    Could not load wardrobe
                  </Text>
                  <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                    {error}
                  </Text>
                  <Pressable
                    onPress={() => void refreshItems()}
                    style={[
                      styles.retryButton,
                      { backgroundColor: colors.primary },
                    ]}
                  >
                    <Text
                      style={[styles.retryText, { color: colors.onPrimary }]}
                    >
                      Retry
                    </Text>
                  </Pressable>
                </View>
              ) : items.length === 0 ? (
                <View style={styles.empty}>
                  <Ionicons
                    name="shirt-outline"
                    size={40}
                    color={colors.textMuted}
                  />
                  <Text style={[styles.emptyTitle, { color: colors.text }]}>
                    Your wardrobe is empty
                  </Text>
                  <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                    Add your first piece of clothing to get started.
                  </Text>
                  <Pressable
                    onPress={() => router.push("/add-item")}
                    style={[
                      styles.retryButton,
                      { backgroundColor: colors.primary },
                    ]}
                  >
                    <Text
                      style={[styles.retryText, { color: colors.onPrimary }]}
                    >
                      Add item
                    </Text>
                  </Pressable>
                </View>
              ) : selectedCategory === FAVORITES_TAB && !hasQuery ? (
                <View style={styles.empty}>
                  <Ionicons
                    name="heart-outline"
                    size={40}
                    color={colors.textMuted}
                  />
                  <Text style={[styles.emptyTitle, { color: colors.text }]}>
                    No favorite items yet
                  </Text>
                  <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                    Tap the heart on any item to save it here.
                  </Text>
                </View>
              ) : (
                <View style={styles.empty}>
                  <Ionicons
                    name="shirt-outline"
                    size={40}
                    color={colors.textMuted}
                  />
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
        </GestureDetector>
      </SkeletonCrossfade>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  fixedTop: {
    paddingHorizontal: PADDING,
    paddingTop: 12,
    paddingBottom: 10,
  },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderRadius: RADIUS.sharp,
    paddingHorizontal: 12,
    height: 46,
  },
  searchInput: { flex: 1, fontSize: 15 },
  railWrap: {
    marginBottom: 10,
  },
  pageContent: {
    paddingHorizontal: PADDING,
    paddingTop: 4,
  },
  count: { fontSize: 12, marginBottom: 8 },
  countSkeleton: { marginTop: 2, marginBottom: 10 },
  row: { gap: GAP, marginBottom: GAP },
  skeletonGridRow: { flexDirection: "row" },
  empty: {
    alignItems: "center",
    paddingTop: 48,
    gap: 6,
    paddingHorizontal: 24,
  },
  emptyTitle: { fontSize: 16, fontWeight: "700" },
  emptyText: { fontSize: 13, textAlign: "center" },
  retryButton: {
    marginTop: 8,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: RADIUS.pill,
  },
  retryText: { fontSize: 14, fontWeight: "700" },
});
