import { Ionicons } from "@expo/vector-icons";
import { useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";

import { FadeInUp } from "@/components/FadeInUp";
import { OutfitCard } from "@/components/OutfitCard";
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

  return (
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
              onPress={onRetry}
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

  const [activeKey, setActiveKey] = useState("All");
  const scrollOffsetsRef = useRef<Record<string, number>>({});

  const cardWidth = (screenWidth - PADDING * 2 - GAP) / 2;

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
      All: outfits,
      [FAVORITES_FILTER]: outfits.filter((o) => Boolean(o.isFavorite)),
    };
    for (const tab of tabs) {
      if (tab.key !== "All" && tab.key !== FAVORITES_FILTER) {
        grouped[tab.key] = outfits.filter((o) => o.occasion === tab.key);
      }
    }
    return grouped;
  }, [outfits, tabs]);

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

      <View style={styles.tabsWrap}>
        <TabbedPager
          tabs={tabs}
          initialKey="All"
          onChange={handleTabChange}
          renderPage={(tabKey) => (
            <OutfitsPage
              tabKey={tabKey}
              outfits={outfitsByTab[tabKey] ?? []}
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
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  tabsWrap: {
    flex: 1,
    paddingTop: 8,
  },
  pageContent: {
    paddingHorizontal: PADDING,
    paddingTop: 4,
  },
  count: { fontSize: 12, marginBottom: 8 },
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
