import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useMemo, useRef, useState } from "react";
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";

import { ItemCardSkeleton } from "@/components/CardSkeletons";
import { FadeInUp } from "@/components/FadeInUp";
import { ItemCard } from "@/components/ItemCard";
import {
  Skeleton,
  SkeletonCrossfade,
  useDelayedLoading,
} from "@/components/Skeleton";
import { TabbedPager, type TabItem } from "@/components/TabbedPager";
import { WardrobeRefreshIndicator } from "@/components/WardrobeRefreshIndicator";
import { CATEGORIES, type WardrobeItem } from "@/constants/wardrobe";
import { useWardrobeRefresh } from "@/hooks/useWardrobeRefresh";
import { useTabBarSpace } from "@/theme/layout";
import { useTheme } from "@/theme/ThemeProvider";
import { useWardrobe } from "@/wardrobe/WardrobeProvider";

const PADDING = 16;
const GAP = 12;

const WARDROBE_TABS: readonly TabItem[] = [
  { key: "All", label: "All" },
  ...CATEGORIES.map((category) => ({ key: category, label: category })),
];

type WardrobePageProps = {
  tabKey: string;
  items: WardrobeItem[];
  allItemsCount: number;
  cardWidth: number;
  tabBarSpace: number;
  isLoading: boolean;
  error: string | null;
  isActive: boolean;
  initialOffset: number;
  onSaveOffset: (key: string, offset: number) => void;
  onActiveScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  onScrollEndDrag: () => void;
  onRetry: () => void;
};

function WardrobePage({
  tabKey,
  items,
  allItemsCount,
  cardWidth,
  tabBarSpace,
  isLoading,
  error,
  isActive,
  initialOffset,
  onSaveOffset,
  onActiveScroll,
  onScrollEndDrag,
  onRetry,
}: WardrobePageProps) {
  const { colors } = useTheme();
  const listRef = useRef<FlatList<WardrobeItem>>(null);
  const restoredRef = useRef(false);
  const showLoading = isLoading && items.length === 0;
  const showSkeleton = useDelayedLoading(showLoading);

  return (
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
            borderRadius={5}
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
      <FlatList
        ref={listRef}
        data={items}
        keyExtractor={(item) => item.id}
        numColumns={2}
        nestedScrollEnabled
        ListHeaderComponent={
          <Text style={[styles.count, { color: colors.textMuted }]}>
            {items.length} {items.length === 1 ? "item" : "items"}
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
        onLayout={() => {
          if (!restoredRef.current && initialOffset > 0) {
            restoredRef.current = true;
            listRef.current?.scrollToOffset({
              offset: initialOffset,
              animated: false,
            });
          }
        }}
        onScroll={(event) => {
          onSaveOffset(tabKey, event.nativeEvent.contentOffset.y);
          if (isActive) {
            onActiveScroll(event);
          }
        }}
        onScrollEndDrag={() => {
          if (isActive) {
            onScrollEndDrag();
          }
        }}
        renderItem={({ item, index }) => (
          <FadeInUp delay={Math.min(index, 8) * 50}>
            <ItemCard item={item} width={cardWidth} />
          </FadeInUp>
        )}
        ListEmptyComponent={
          error ? (
            <View style={styles.empty}>
              <Ionicons name="cloud-offline-outline" size={40} color={colors.danger} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                Could not load wardrobe
              </Text>
              <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                {error}
              </Text>
              <Pressable
                onPress={onRetry}
                style={[styles.retryButton, { backgroundColor: colors.primary }]}
              >
                <Text style={[styles.retryText, { color: colors.onPrimary }]}>
                  Retry
                </Text>
              </Pressable>
            </View>
          ) : allItemsCount === 0 ? (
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
    </SkeletonCrossfade>
  );
}

export default function WardrobeScreen() {
  const { colors } = useTheme();
  const tabBarSpace = useTabBarSpace();
  const { width: screenWidth } = useWindowDimensions();
  const { items, isLoading, error, refreshItems } = useWardrobe();
  const refresh = useWardrobeRefresh(refreshItems);

  const [query, setQuery] = useState("");
  const [activeKey, setActiveKey] = useState("All");
  const scrollOffsetsRef = useRef<Record<string, number>>({});

  const cardWidth = (screenWidth - PADDING * 2 - GAP) / 2;

  const queriedItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q === "") return items;
    return items.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.colorName.toLowerCase().includes(q)
    );
  }, [items, query]);

  const itemsByTab = useMemo(() => {
    const grouped: Record<string, WardrobeItem[]> = { All: queriedItems };
    for (const category of CATEGORIES) {
      grouped[category] = queriedItems.filter(
        (item) => item.category === category
      );
    }
    return grouped;
  }, [queriedItems]);

  function handleTabChange(nextKey: string) {
    setActiveKey(nextKey);
    refresh.setScrollY(scrollOffsetsRef.current[nextKey] ?? 0);
  }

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
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </Pressable>
          )}
        </View>
      </View>

      <TabbedPager
        tabs={WARDROBE_TABS}
        initialKey="All"
        onChange={handleTabChange}
        renderPage={(tabKey) => (
          <WardrobePage
            tabKey={tabKey}
            items={itemsByTab[tabKey] ?? []}
            allItemsCount={items.length}
            cardWidth={cardWidth}
            tabBarSpace={tabBarSpace}
            isLoading={isLoading}
            error={error}
            isActive={activeKey === tabKey}
            initialOffset={scrollOffsetsRef.current[tabKey] ?? 0}
            onSaveOffset={(key, offset) => {
              scrollOffsetsRef.current[key] = offset;
            }}
            onActiveScroll={refresh.scrollProps.onScroll}
            onScrollEndDrag={refresh.scrollProps.onScrollEndDrag}
            onRetry={() => void refreshItems()}
          />
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  fixedTop: {
    paddingHorizontal: PADDING,
    paddingTop: 12,
    paddingBottom: 8,
  },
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
  pageContent: {
    paddingHorizontal: PADDING,
    paddingTop: 4,
  },
  count: { fontSize: 12, marginBottom: 8 },
  countSkeleton: { marginTop: 2, marginBottom: 10 },
  row: { gap: GAP, marginBottom: GAP },
  skeletonGridRow: { flexDirection: "row" },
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
