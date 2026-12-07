import { Ionicons } from "@expo/vector-icons";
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

import { OutfitCardSkeleton } from "@/components/CardSkeletons";
import { FadeInUp } from "@/components/FadeInUp";
import { OutfitCard } from "@/components/OutfitCard";
import {
  Skeleton,
  SkeletonCrossfade,
  useDelayedLoading,
} from "@/components/Skeleton";
import { TabbedPager, type TabItem } from "@/components/TabbedPager";
import { WardrobeRefreshIndicator } from "@/components/WardrobeRefreshIndicator";
import type { Outfit } from "@/constants/wardrobe";
import { useWardrobeRefresh } from "@/hooks/useWardrobeRefresh";
import { useOutfits } from "@/outfits/OutfitsProvider";
import { useTabBarSpace } from "@/theme/layout";
import { useTheme } from "@/theme/ThemeProvider";
import { useWardrobe } from "@/wardrobe/WardrobeProvider";

const PADDING = 16;
const GAP = 12;
const FAVORITES_FILTER = "Favorites";

type OutfitsPageProps = {
  tabKey: string;
  outfits: Outfit[];
  allOutfitsCount: number;
  hasQuery: boolean;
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

function OutfitsPage({
  tabKey,
  outfits,
  allOutfitsCount,
  hasQuery,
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
}: OutfitsPageProps) {
  const { colors } = useTheme();
  const listRef = useRef<FlatList<Outfit>>(null);
  const restoredRef = useRef(false);
  const showLoading = isLoading && allOutfitsCount === 0;
  const showSkeleton = useDelayedLoading(showLoading);

  return (
    <SkeletonCrossfade
      fill
      isLoading={showLoading}
      showSkeleton={showSkeleton}
      accessibilityLabel="Loading outfits"
      skeleton={
        <View style={[styles.pageContent, { paddingBottom: tabBarSpace }]}>
          <Skeleton
            width={62}
            height={12}
            borderRadius={5}
            style={styles.countSkeleton}
          />
          {[0, 1, 2].map((rowIndex) => (
            <View key={rowIndex} style={[styles.row, styles.skeletonGridRow]}>
              <OutfitCardSkeleton width={cardWidth} />
              <OutfitCardSkeleton width={cardWidth} />
            </View>
          ))}
        </View>
      }
    >
      <FlatList
        ref={listRef}
        data={outfits}
        keyExtractor={(outfit) => outfit.id}
        numColumns={2}
        nestedScrollEnabled
        ListHeaderComponent={
          <Text style={[styles.count, { color: colors.textMuted }]}>
            {outfits.length} {outfits.length === 1 ? "outfit" : "outfits"}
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
            <OutfitCard outfit={item} width={cardWidth} />
          </FadeInUp>
        )}
        ListEmptyComponent={
          error ? (
            <View style={styles.empty}>
              <Ionicons name="cloud-offline-outline" size={40} color={colors.danger} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                Could not load outfits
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
          ) : hasQuery ? (
            <View style={styles.empty}>
              <Ionicons name="albums-outline" size={40} color={colors.textMuted} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                Nothing found
              </Text>
              <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                Try a different search or occasion.
              </Text>
            </View>
          ) : (
            <View style={styles.empty}>
              <Ionicons
                name={tabKey === FAVORITES_FILTER ? "heart-outline" : "albums-outline"}
                size={40}
                color={colors.textMuted}
              />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                {tabKey === FAVORITES_FILTER
                  ? "No favorite outfits yet"
                  : "No outfits yet"}
              </Text>
              <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                {tabKey === FAVORITES_FILTER
                  ? "Tap the heart on any outfit to save it here."
                  : "Outfits you create will show up here."}
              </Text>
            </View>
          )
        }
      />
    </SkeletonCrossfade>
  );
}

export default function OutfitsScreen() {
  const { colors } = useTheme();
  const tabBarSpace = useTabBarSpace();
  const { width: screenWidth } = useWindowDimensions();
  const { outfits, isLoading, error, refreshOutfits } = useOutfits();
  const { refreshItems } = useWardrobe();
  const refresh = useWardrobeRefresh(async () => {
    await Promise.all([refreshOutfits(), refreshItems()]);
  });

  const [query, setQuery] = useState("");
  const [activeKey, setActiveKey] = useState("All");
  const scrollOffsetsRef = useRef<Record<string, number>>({});

  const cardWidth = (screenWidth - PADDING * 2 - GAP) / 2;

  const trimmedQuery = query.trim().toLowerCase();

  const queriedOutfits = useMemo(() => {
    if (trimmedQuery === "") return outfits;
    return outfits.filter(
      (outfit) =>
        outfit.name.toLowerCase().includes(trimmedQuery) ||
        outfit.occasion.toLowerCase().includes(trimmedQuery)
    );
  }, [outfits, trimmedQuery]);

  // Build the tab list from the data, so new occasions appear automatically.
  const tabs: TabItem[] = useMemo(() => {
    const uniqueOccasions = Array.from(new Set(outfits.map((o) => o.occasion)))
      .filter((o) => o !== "All" && o !== FAVORITES_FILTER);
    return ["All", FAVORITES_FILTER, ...uniqueOccasions].map((occasion) => ({
      key: occasion,
      label: occasion,
    }));
  }, [outfits]);

  const outfitsByTab = useMemo(() => {
    const grouped: Record<string, Outfit[]> = {
      All: queriedOutfits,
      [FAVORITES_FILTER]: queriedOutfits.filter((o) => Boolean(o.isFavorite)),
    };
    for (const tab of tabs) {
      if (tab.key !== "All" && tab.key !== FAVORITES_FILTER) {
        grouped[tab.key] = queriedOutfits.filter((o) => o.occasion === tab.key);
      }
    }
    return grouped;
  }, [queriedOutfits, tabs]);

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
        accessibilityLabel="Refreshing outfits"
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
            placeholder="Search by name or occasion"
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
        tabs={tabs}
        initialKey="All"
        onChange={handleTabChange}
        renderPage={(tabKey) => (
          <OutfitsPage
            tabKey={tabKey}
            outfits={outfitsByTab[tabKey] ?? []}
            allOutfitsCount={outfits.length}
            hasQuery={trimmedQuery !== ""}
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
            onRetry={() => void refreshOutfits()}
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
