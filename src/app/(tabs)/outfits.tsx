import { Ionicons } from "@expo/vector-icons";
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
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AiStylistModal } from "@/components/AiStylistModal";
import {
  AiOutfitBannerSkeleton,
  OutfitCardSkeleton,
  SectionHeaderSkeleton,
} from "@/components/CardSkeletons";
import { FadeInUp } from "@/components/FadeInUp";
import { OutfitCard } from "@/components/OutfitCard";
import {
  PullToRefresh,
  usePullToRefreshControl,
  usePullToRefreshList,
} from "@/components/PullToRefresh";
import {
  SkeletonCrossfade,
  useDelayedLoading,
} from "@/components/Skeleton";
import { TabbedPager, type TabItem } from "@/components/TabbedPager";
import { RADIUS } from "@/constants/radius";
import type { Outfit } from "@/constants/wardrobe";
import { useOutfits } from "@/outfits/OutfitsProvider";
import { useTabBarSpace } from "@/theme/layout";
import { useTheme } from "@/theme/ThemeProvider";
import { useWardrobe } from "@/wardrobe/WardrobeProvider";

const PADDING = 16;
const GAP = 12;
const FAVORITES_FILTER = "Favorites";

type SortMode = "newest" | "oldest" | "mostItems";

const SORT_LABELS: Record<SortMode, string> = {
  newest: "Newest ↓",
  oldest: "Oldest ↑",
  mostItems: "Most items ↓",
};

const SORT_ORDER: SortMode[] = ["newest", "oldest", "mostItems"];

function AiOutfitBanner({ onOpenAi }: { onOpenAi: () => void }) {
  const { colors, isDark } = useTheme();
  const cardBg = isDark ? "#4D2699" : colors.primary;
  const cardBorder = isDark ? "rgba(160, 116, 245, 0.36)" : "transparent";

  return (
    <Pressable
      onPress={onOpenAi}
      accessibilityRole="button"
      accessibilityLabel="Create outfit with AI"
      style={({ pressed }) => [
        styles.aiBanner,
        { backgroundColor: cardBg, borderColor: cardBorder },
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.aiTextCol}>
        <Text style={styles.aiEyebrow}>AI Stylist</Text>
        <Text style={styles.aiTitle}>Create outfit with AI</Text>
        <Text style={styles.aiSub}>
          Pair pieces from your wardrobe automatically
        </Text>

        <View style={styles.aiButton}>
          <Text style={styles.aiButtonText}>Style with AI</Text>
          <Ionicons name="arrow-forward" size={14} color="#4D2699" />
        </View>
      </View>

      <View style={styles.aiArtWrap} pointerEvents="none">
        <View style={styles.aiArtCardBack}>
          <Ionicons
            name="layers-outline"
            size={28}
            color="rgba(251, 248, 241, 0.45)"
          />
        </View>
        <View style={styles.aiArtCardFront}>
          <Ionicons
            name="shirt-outline"
            size={34}
            color="rgba(251, 248, 241, 0.9)"
          />
          <View style={styles.aiSparkleBadge}>
            <Ionicons name="sparkles" size={12} color="#FCE196" />
          </View>
        </View>
      </View>
    </Pressable>
  );
}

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
  sortMode: SortMode;
  onCycleSort: () => void;
  onSaveOffset: (key: string, offset: number) => void;
  onRetry: () => void;
  onOpenAi: () => void;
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
  sortMode,
  onCycleSort,
  onSaveOffset,
  onRetry,
  onOpenAi,
}: OutfitsPageProps) {
  const { colors } = useTheme();
  const listRef = useRef<FlatList<string>>(null);
  const restoredRef = useRef(false);
  const showLoading = isLoading && allOutfitsCount === 0;
  const showSkeleton = useDelayedLoading(showLoading);
  const { listGesture, setScrollY } = usePullToRefreshList();

  const { leftColumn, rightColumn } = useMemo(() => {
    const left: { outfit: Outfit; index: number }[] = [];
    const right: { outfit: Outfit; index: number }[] = [];
    outfits.forEach((outfit, index) => {
      if (index % 2 === 0) {
        left.push({ outfit, index });
      } else {
        right.push({ outfit, index });
      }
    });
    return { leftColumn: left, rightColumn: right };
  }, [outfits]);

  return (
    <SkeletonCrossfade
      fill
      isLoading={showLoading}
      showSkeleton={showSkeleton}
      accessibilityLabel="Loading outfits"
      skeleton={
        <View style={[styles.pageContent, { paddingBottom: tabBarSpace }]}>
          <View style={styles.aiWrap}>
            <AiOutfitBannerSkeleton />
          </View>
          <SectionHeaderSkeleton horizontalPadding={0} />
          <View style={styles.masonryRow}>
            <View style={styles.masonryCol}>
              <OutfitCardSkeleton width={cardWidth} featured />
              <OutfitCardSkeleton width={cardWidth} />
            </View>
            <View style={styles.masonryCol}>
              <OutfitCardSkeleton width={cardWidth} />
              <OutfitCardSkeleton width={cardWidth} />
            </View>
          </View>
        </View>
      }
    >
      <GestureDetector gesture={listGesture}>
        <FlatList
          ref={listRef}
          data={outfits.length > 0 ? ["masonry"] : []}
          keyExtractor={(item) => item}
          nestedScrollEnabled
          overScrollMode="never"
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
            const y = event.nativeEvent.contentOffset.y;
            onSaveOffset(tabKey, y);
            if (isActive) {
              setScrollY(y);
            }
          }}
          ListHeaderComponent={
            <View>
              <FadeInUp style={styles.aiWrap}>
                <AiOutfitBanner onOpenAi={onOpenAi} />
              </FadeInUp>

              {outfits.length > 0 ? (
                <FadeInUp delay={50} style={styles.sectionHeader}>
                  <View style={styles.sectionTitleGroup}>
                    <Text style={[styles.sectionTitle, { color: colors.text }]}>
                      Saved Combinations
                    </Text>
                    <View
                      style={[
                        styles.countBadge,
                        { backgroundColor: colors.accentSoft },
                      ]}
                    >
                      <Text
                        style={[
                          styles.countBadgeText,
                          { color: colors.accentText },
                        ]}
                      >
                        {outfits.length}
                      </Text>
                    </View>
                  </View>

                  <Pressable
                    onPress={onCycleSort}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={`Sort outfits: ${SORT_LABELS[sortMode]}`}
                    style={({ pressed }) => [pressed && styles.pressed]}
                  >
                    <Text style={[styles.sortLabel, { color: colors.primary }]}>
                      {SORT_LABELS[sortMode]}
                    </Text>
                  </Pressable>
                </FadeInUp>
              ) : null}
            </View>
          }
          renderItem={() => (
            <View style={styles.masonryRow}>
              <View style={styles.masonryCol}>
                {leftColumn.map(({ outfit, index }) => (
                  <FadeInUp key={outfit.id} delay={Math.min(index, 8) * 50}>
                    <OutfitCard
                      outfit={outfit}
                      width={cardWidth}
                      featured={index === 0}
                    />
                  </FadeInUp>
                ))}
              </View>

              <View style={styles.masonryCol}>
                {rightColumn.map(({ outfit, index }) => (
                  <FadeInUp key={outfit.id} delay={Math.min(index, 8) * 50}>
                    <OutfitCard outfit={outfit} width={cardWidth} />
                  </FadeInUp>
                ))}
              </View>
            </View>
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
                <Ionicons
                  name="albums-outline"
                  size={40}
                  color={colors.textMuted}
                />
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
                  name={
                    tabKey === FAVORITES_FILTER
                      ? "heart-outline"
                      : "albums-outline"
                  }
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
                    : "Tap + below to create your first outfit."}
                </Text>
              </View>
            )
          }
        />
      </GestureDetector>
    </SkeletonCrossfade>
  );
}

export default function OutfitsScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { refreshOutfits } = useOutfits();
  const { refreshItems } = useWardrobe();

  const handleRefresh = useCallback(async () => {
    const [outfitsOk, itemsOk] = await Promise.all([
      refreshOutfits(),
      refreshItems(),
    ]);
    if (!outfitsOk || !itemsOk) {
      throw new Error("Could not refresh outfits. Please try again.");
    }
  }, [refreshItems, refreshOutfits]);

  return (
    <PullToRefresh
      onRefresh={handleRefresh}
      hasTabPager
      topInset={Math.max(insets.top, 12)}
      accessibilityLabel="Refreshing outfits"
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <OutfitsContent />
    </PullToRefresh>
  );
}

function OutfitsContent() {
  const { colors } = useTheme();
  const tabBarSpace = useTabBarSpace();
  const { width: screenWidth } = useWindowDimensions();
  const { outfits, isLoading, error, refreshOutfits } = useOutfits();
  const { setScrollY } = usePullToRefreshControl();

  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [sortMode, setSortMode] = useState<SortMode>("newest");
  const [activeKey, setActiveKey] = useState("All");
  const [aiSheetOpen, setAiSheetOpen] = useState(false);
  const scrollOffsetsRef = useRef<Record<string, number>>({});

  const cardWidth = (screenWidth - PADDING * 2 - GAP) / 2;
  const trimmedQuery = query.trim().toLowerCase();

  const sortedOutfits = useMemo(() => {
    const copy = [...outfits];
    if (sortMode === "newest") {
      return copy.reverse();
    }
    if (sortMode === "mostItems") {
      return copy.sort((a, b) => b.itemIds.length - a.itemIds.length);
    }
    return copy;
  }, [outfits, sortMode]);

  const queriedOutfits = useMemo(() => {
    if (trimmedQuery === "") return sortedOutfits;
    return sortedOutfits.filter(
      (outfit) =>
        outfit.name.toLowerCase().includes(trimmedQuery) ||
        outfit.occasion.toLowerCase().includes(trimmedQuery)
    );
  }, [sortedOutfits, trimmedQuery]);

  // Build the tab list from the data, so new occasions appear automatically.
  const tabs: TabItem[] = useMemo(() => {
    const uniqueOccasions = Array.from(new Set(outfits.map((o) => o.occasion)))
      .filter((o) => o !== "All" && o !== FAVORITES_FILTER);
    return ["All", FAVORITES_FILTER, ...uniqueOccasions].map((occasion) => ({
      key: occasion,
      label: occasion,
    }));
  }, [outfits]);

  const categoryCount = useMemo(
    () => new Set(outfits.map((o) => o.occasion)).size,
    [outfits]
  );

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
    setScrollY(scrollOffsetsRef.current[nextKey] ?? 0);
  }

  function toggleSearch() {
    if (searchOpen) {
      setSearchOpen(false);
      setQuery("");
      return;
    }
    setSearchOpen(true);
  }

  function cycleSort() {
    setSortMode((current) => {
      const idx = SORT_ORDER.indexOf(current);
      return SORT_ORDER[(idx + 1) % SORT_ORDER.length];
    });
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.topHeaderArea}>
        {!isLoading || outfits.length > 0 ? (
          <View
            style={[
              styles.summaryPill,
              { backgroundColor: colors.glassActive },
            ]}
          >
            <Text
              style={[styles.summaryText, { color: colors.primary }]}
              numberOfLines={1}
            >
              {outfits.length}{" "}
              {outfits.length === 1 ? "Saved Outfit" : "Saved Outfits"} ·{" "}
              {categoryCount}{" "}
              {categoryCount === 1 ? "Category" : "Categories"}
            </Text>
          </View>
        ) : (
          <View style={styles.summaryPillPlaceholder} />
        )}

        <View style={styles.headerRow}>
          <View style={styles.titleBlock}>
            <Text style={[styles.screenTitle, { color: colors.text }]}>
              Outfits
            </Text>
            <Text style={[styles.screenSubtitle, { color: colors.textMuted }]}>
              Your Styled Looks
            </Text>
          </View>

          <View style={styles.headerActions}>
            <Pressable
              onPress={toggleSearch}
              accessibilityRole="button"
              accessibilityLabel={searchOpen ? "Close search" : "Search outfits"}
              style={({ pressed }) => [
                styles.iconCircle,
                {
                  backgroundColor: searchOpen
                    ? colors.glassActive
                    : colors.surface,
                  borderColor: searchOpen ? colors.primary : colors.border,
                },
                pressed && styles.pressed,
              ]}
            >
              <Ionicons
                name={searchOpen ? "close" : "search-outline"}
                size={19}
                color={searchOpen ? colors.primary : colors.text}
              />
            </Pressable>

            <Pressable
              onPress={cycleSort}
              accessibilityRole="button"
              accessibilityLabel={`Sort outfits: ${SORT_LABELS[sortMode]}`}
              style={({ pressed }) => [
                styles.iconCircle,
                {
                  backgroundColor:
                    sortMode !== "newest" ? colors.glassActive : colors.surface,
                  borderColor:
                    sortMode !== "newest" ? colors.primary : colors.border,
                },
                pressed && styles.pressed,
              ]}
            >
              <Ionicons
                name="options-outline"
                size={19}
                color={sortMode !== "newest" ? colors.primary : colors.text}
              />
            </Pressable>
          </View>
        </View>

        {searchOpen ? (
          <View
            style={[
              styles.search,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Ionicons name="search" size={18} color={colors.textMuted} />
            <TextInput
              autoFocus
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
                <Ionicons
                  name="close-circle"
                  size={18}
                  color={colors.textMuted}
                />
              </Pressable>
            )}
          </View>
        ) : null}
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
            sortMode={sortMode}
            onCycleSort={cycleSort}
            onSaveOffset={(key, offset) => {
              scrollOffsetsRef.current[key] = offset;
            }}
            onRetry={() => void refreshOutfits()}
            onOpenAi={() => setAiSheetOpen(true)}
          />
        )}
      />

      <AiStylistModal
        visible={aiSheetOpen}
        onClose={() => setAiSheetOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topHeaderArea: {
    paddingHorizontal: PADDING,
    paddingTop: 6,
    paddingBottom: 6,
    gap: 12,
  },
  summaryPill: {
    alignSelf: "center",
    borderRadius: RADIUS.sharp,
    paddingHorizontal: 14,
    paddingVertical: 5,
    maxWidth: "100%",
  },
  summaryText: {
    fontSize: 12,
    fontWeight: "600",
    flexShrink: 1,
  },
  summaryPillPlaceholder: {
    height: 26,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  titleBlock: {
    flex: 1,
    gap: 1,
  },
  screenTitle: {
    fontSize: 26,
    fontWeight: "800",
    lineHeight: 30,
  },
  screenSubtitle: {
    fontSize: 13,
    fontWeight: "500",
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderRadius: RADIUS.sharp,
    paddingHorizontal: 12,
    height: 44,
  },
  searchInput: { flex: 1, fontSize: 15 },
  pageContent: {
    paddingHorizontal: PADDING,
    paddingTop: 8,
  },
  aiWrap: {
    marginBottom: 18,
  },
  aiBanner: {
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    padding: 18,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    overflow: "hidden",
  },
  aiTextCol: {
    flex: 1,
    gap: 4,
  },
  aiEyebrow: {
    color: "rgba(251, 248, 241, 0.78)",
    fontSize: 12,
    fontWeight: "600",
  },
  aiTitle: {
    color: "#FBF8F1",
    fontSize: 20,
    fontWeight: "800",
    lineHeight: 24,
  },
  aiSub: {
    color: "rgba(251, 248, 241, 0.84)",
    fontSize: 12.5,
    lineHeight: 17,
  },
  aiButton: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 10,
    backgroundColor: "#FBF8F1",
    borderRadius: RADIUS.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  aiButtonText: {
    color: "#4D2699",
    fontSize: 12.5,
    fontWeight: "800",
  },
  aiArtWrap: {
    width: 84,
    height: 84,
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },
  aiArtCardBack: {
    position: "absolute",
    width: 64,
    height: 70,
    borderRadius: RADIUS.sharp,
    borderWidth: 1.5,
    borderColor: "rgba(251, 248, 241, 0.28)",
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    alignItems: "center",
    justifyContent: "center",
    transform: [{ rotate: "10deg" }, { translateX: 8 }],
  },
  aiArtCardFront: {
    width: 68,
    height: 74,
    borderRadius: RADIUS.sharp,
    borderWidth: 1.5,
    borderColor: "rgba(251, 248, 241, 0.45)",
    backgroundColor: "rgba(255, 255, 255, 0.14)",
    alignItems: "center",
    justifyContent: "center",
    transform: [{ rotate: "-6deg" }, { translateX: -6 }],
  },
  aiSparkleBadge: {
    position: "absolute",
    top: -6,
    right: -6,
    width: 24,
    height: 24,
    borderRadius: RADIUS.pill,
    backgroundColor: "rgba(26, 15, 51, 0.55)",
    alignItems: "center",
    justifyContent: "center",
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  sectionTitleGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "800",
  },
  countBadge: {
    borderRadius: RADIUS.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  countBadgeText: {
    fontSize: 12,
    fontWeight: "700",
  },
  sortLabel: {
    fontSize: 12.5,
    fontWeight: "700",
  },
  masonryRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: GAP,
  },
  masonryCol: {
    flex: 1,
    gap: GAP,
  },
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
  pressed: { opacity: 0.85 },
});
