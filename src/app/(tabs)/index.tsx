import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import {
  Alert,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  HeroFitSkeleton,
  ItemCardSkeleton,
  OutfitCardSkeleton,
  SectionHeaderSkeleton,
} from "@/components/CardSkeletons";
import { FadeInUp } from "@/components/FadeInUp";
import {
  FadeInImage,
  SkeletonCrossfade,
  useDelayedLoading,
} from "@/components/Skeleton";
import { WardrobeRefreshIndicator } from "@/components/WardrobeRefreshIndicator";
import { CATEGORY_ICONS } from "@/constants/itemOptions";
import type { Outfit, WardrobeItem } from "@/constants/wardrobe";
import { useWardrobeRefresh } from "@/hooks/useWardrobeRefresh";
import { useOutfits } from "@/outfits/OutfitsProvider";
import { useProfile } from "@/profile/ProfileProvider";
import { useTabBarSpace } from "@/theme/layout";
import { useTheme } from "@/theme/ThemeProvider";
import { useWardrobe } from "@/wardrobe/WardrobeProvider";

const RECENT_ADDED_LABELS = [
  "Added 2h ago",
  "Added 5h ago",
  "Added 1d ago",
  "Added 2d ago",
  "Added 4d ago",
  "Added 1w ago",
] as const;

type HomeSectionHeaderProps = {
  title: string;
  count?: number;
  actionLabel?: string;
  actionPill?: boolean;
  onAction?: () => void;
};

function HomeSectionHeader({
  title,
  count,
  actionLabel,
  actionPill = false,
  onAction,
}: HomeSectionHeaderProps) {
  const { colors } = useTheme();

  return (
    <View style={styles.sectionHeader}>
      <View style={styles.sectionTitleGroup}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>{title}</Text>
        {typeof count === "number" ? (
          <View
            style={[styles.countBadge, { backgroundColor: colors.glassActive }]}
          >
            <Text style={[styles.countBadgeText, { color: colors.primary }]}>
              {count}
            </Text>
          </View>
        ) : null}
      </View>

      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          hitSlop={8}
          style={({ pressed }) => [
            actionPill
              ? [styles.headerAddPill, { backgroundColor: colors.glassActive }]
              : undefined,
            pressed && styles.pressed,
          ]}
        >
          <Text
            style={[
              actionPill ? styles.headerAddText : styles.seeAll,
              { color: colors.primary },
            ]}
          >
            {actionLabel}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function PieceThumbnail({
  item,
  size,
  radius,
  iconSize,
}: {
  item: WardrobeItem;
  size: number;
  radius: number;
  iconSize: number;
}) {
  return (
    <View
      style={[
        styles.thumbBase,
        {
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: item.color,
        },
      ]}
    >
      {item.imageUri ? (
        <FadeInImage
          uri={item.imageUri}
          resizeMode="cover"
          borderRadius={radius}
          fallback={
            <View style={styles.fallbackCenter}>
              <Ionicons
                name={CATEGORY_ICONS[item.category]}
                size={iconSize}
                color="rgba(0,0,0,0.34)"
              />
            </View>
          }
        />
      ) : (
        <Ionicons
          name={CATEGORY_ICONS[item.category]}
          size={iconSize}
          color="rgba(0,0,0,0.34)"
        />
      )}
    </View>
  );
}

export default function HomeScreen() {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { profile } = useProfile();
  const tabBarSpace = useTabBarSpace();
  const { items, isLoading: itemsLoading, error: itemsError, refreshItems } =
    useWardrobe();
  const {
    outfits,
    isLoading: outfitsLoading,
    error: outfitsError,
    refreshOutfits,
  } = useOutfits();

  const [likedItemIds, setLikedItemIds] = useState<Record<string, boolean>>({});

  const refresh = useWardrobeRefresh(async () => {
    await Promise.all([refreshItems(), refreshOutfits()]);
  });

  const itemById = useMemo(() => {
    const map = new Map<string, WardrobeItem>();
    for (const item of items) {
      map.set(item.id, item);
    }
    return map;
  }, [items]);

  // Newest first.
  const recentItems = useMemo(() => [...items].reverse().slice(0, 6), [items]);
  const recentOutfits = useMemo(
    () => [...outfits].reverse().slice(0, 4),
    [outfits]
  );

  const heroOutfit = recentOutfits[0];
  const heroPieces = useMemo(
    () =>
      heroOutfit
        ? heroOutfit.itemIds
            .map((itemId) => itemById.get(itemId))
            .filter((entry): entry is WardrobeItem => entry !== undefined)
        : [],
    [heroOutfit, itemById]
  );

  const showItemsLoading = itemsLoading && recentItems.length === 0;
  const showOutfitsLoading = outfitsLoading && recentOutfits.length === 0;
  const showItemsSkeleton = useDelayedLoading(showItemsLoading);
  const showOutfitsSkeleton = useDelayedLoading(showOutfitsLoading);

  const displayName = profile.name.trim() || "there";
  const initial = (profile.name.trim()[0] ?? "?").toUpperCase();

  const heroCardBg = isDark ? "#4D2699" : colors.primary;
  const heroCardBorder = isDark ? "rgba(160, 116, 245, 0.36)" : "transparent";

  const dominantColorLabel = useMemo(() => {
    if (items.length === 0) return "Warm neutrals";
    const counts = new Map<string, number>();
    for (const item of items) {
      counts.set(item.colorName, (counts.get(item.colorName) ?? 0) + 1);
    }
    let topColor = items[0].colorName;
    let maxCount = 0;
    for (const [colorName, count] of counts) {
      if (count > maxCount) {
        maxCount = count;
        topColor = colorName;
      }
    }
    return `Mostly ${topColor.toLowerCase()}`;
  }, [items]);

  function resolvePieces(outfit: Outfit): WardrobeItem[] {
    return outfit.itemIds
      .map((id) => itemById.get(id))
      .filter((entry): entry is WardrobeItem => entry !== undefined);
  }

  function toggleLikedItem(itemId: string) {
    setLikedItemIds((prev) => ({ ...prev, [itemId]: !prev[itemId] }));
  }

  function renderTiltedCollage() {
    const previewPieces = heroPieces.slice(0, 3);
    if (previewPieces.length === 0) {
      return (
        <View style={styles.collageStage}>
          <View
            style={[
              styles.collageCard,
              styles.collageSingle,
              { backgroundColor: "rgba(251, 248, 241, 0.16)" },
            ]}
          >
            <Ionicons
              name="sparkles-outline"
              size={30}
              color="rgba(251, 248, 241, 0.85)"
            />
            <View style={styles.collageTag}>
              <Text style={styles.collageTagText} numberOfLines={1}>
                Add pieces
              </Text>
            </View>
          </View>
        </View>
      );
    }

    const slotStyles = [
      styles.collageBackLeft,
      styles.collageBackRight,
      styles.collageFrontCenter,
    ];

    return (
      <View style={styles.collageStage}>
        {previewPieces.map((piece, index) => (
          <View
            key={piece.id}
            style={[
              styles.collageCard,
              previewPieces.length === 1
                ? styles.collageSingle
                : slotStyles[index] ?? styles.collageFrontCenter,
              { backgroundColor: piece.color },
            ]}
          >
            {piece.imageUri ? (
              <FadeInImage
                uri={piece.imageUri}
                resizeMode="cover"
                borderRadius={12}
                fallback={
                  <View style={styles.fallbackCenter}>
                    <Ionicons
                      name={CATEGORY_ICONS[piece.category]}
                      size={24}
                      color="rgba(0,0,0,0.34)"
                    />
                  </View>
                }
              />
            ) : (
              <Ionicons
                name={CATEGORY_ICONS[piece.category]}
                size={24}
                color="rgba(0,0,0,0.34)"
              />
            )}
            <View style={styles.collageTag}>
              <Text style={styles.collageTagText} numberOfLines={1}>
                {piece.name}
              </Text>
            </View>
          </View>
        ))}
      </View>
    );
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

      <ScrollView
        style={styles.container}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: Math.max(insets.top, 12) + 6,
            paddingBottom: tabBarSpace,
          },
        ]}
        showsVerticalScrollIndicator={false}
        {...refresh.scrollProps}
      >
        {/* 1. Weather pill + 2. Brand header */}
        <FadeInUp style={styles.topSection}>
          <View
            style={[
              styles.weatherPill,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Ionicons name="sunny-outline" size={14} color={colors.accent} />
            <Text
              style={[styles.weatherText, { color: colors.textMuted }]}
              numberOfLines={1}
            >
              22°C · Sunny · Light jacket recommended
            </Text>
          </View>

          <View style={styles.headerRow}>
            <View style={styles.headerLeft}>
              <Pressable
                onPress={() => router.navigate("/profile")}
                accessibilityRole="button"
                accessibilityLabel="Open profile"
                style={({ pressed }) => [
                  styles.avatarButton,
                  { backgroundColor: colors.primary },
                  pressed && styles.pressed,
                ]}
              >
                <Text style={[styles.avatarText, { color: colors.onPrimary }]}>
                  {initial}
                </Text>
              </Pressable>

              <View style={styles.brandBlock}>
                <Text
                  style={[styles.greeting, { color: colors.textMuted }]}
                  numberOfLines={1}
                >
                  Hey {displayName},
                </Text>
                <Text style={[styles.brandTitle, { color: colors.text }]}>
                  VESTRA
                </Text>
              </View>
            </View>

            <View style={styles.headerActions}>
              <Pressable
                onPress={() => router.push("/notifications")}
                accessibilityRole="button"
                accessibilityLabel="Notifications"
                style={({ pressed }) => [
                  styles.iconCircle,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                  pressed && styles.pressed,
                ]}
              >
                <Ionicons
                  name="notifications-outline"
                  size={19}
                  color={colors.text}
                />
              </Pressable>

              <Pressable
                onPress={() => router.navigate("/wardrobe")}
                accessibilityRole="button"
                accessibilityLabel="Search wardrobe"
                style={({ pressed }) => [
                  styles.iconCircle,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                  pressed && styles.pressed,
                ]}
              >
                <Ionicons name="search-outline" size={19} color={colors.text} />
              </Pressable>
            </View>
          </View>
        </FadeInUp>

        {/* 3. Today's AI fit hero card */}
        <FadeInUp delay={60}>
          <SkeletonCrossfade
            isLoading={showOutfitsLoading}
            showSkeleton={showOutfitsSkeleton}
            accessibilityLabel="Loading today's fit"
            style={showOutfitsLoading ? styles.heroPlaceholder : undefined}
            skeleton={<HeroFitSkeleton />}
          >
            {outfitsError && outfits.length === 0 ? (
              <View
                style={[
                  styles.emptyCard,
                  { backgroundColor: colors.surface, borderColor: colors.danger },
                ]}
              >
                <Text style={[styles.emptyTitle, { color: colors.text }]}>
                  Could not load today&apos;s fit
                </Text>
                <Text style={[styles.emptySub, { color: colors.textMuted }]}>
                  {outfitsError}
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
            ) : heroOutfit ? (
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: "/outfit/[id]",
                    params: { id: heroOutfit.id },
                  })
                }
                style={({ pressed }) => [
                  styles.heroCard,
                  {
                    backgroundColor: heroCardBg,
                    borderColor: heroCardBorder,
                  },
                  pressed && styles.pressed,
                ]}
              >
                <View style={styles.heroTopRow}>
                  <View style={styles.heroLabelPill}>
                    <Ionicons name="sparkles" size={12} color="#FBF8F1" />
                    <Text style={styles.heroLabelText}>TODAY&apos;S AI FIT</Text>
                  </View>

                  <View style={styles.matchBadge}>
                    <Text style={styles.matchBadgeText}>96% match</Text>
                  </View>
                </View>

                <View style={styles.heroBody}>
                  <View style={styles.heroTextCol}>
                    <Text style={styles.heroTitle} numberOfLines={2}>
                      {heroOutfit.name}
                    </Text>
                    <Text style={styles.heroSub} numberOfLines={1}>
                      {heroOutfit.occasion} · {heroPieces.length}{" "}
                      {heroPieces.length === 1 ? "piece" : "pieces"}
                    </Text>

                    <Pressable
                      onPress={() =>
                        Alert.alert("Today's AI fit", "Coming soon")
                      }
                      accessibilityRole="button"
                      style={({ pressed }) => [
                        styles.wearTodayButton,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Ionicons
                        name="checkmark-circle-outline"
                        size={16}
                        color="#4D2699"
                      />
                      <Text style={styles.wearTodayText}>Wear today</Text>
                    </Pressable>
                  </View>

                  {renderTiltedCollage()}
                </View>
              </Pressable>
            ) : (
              <View
                style={[
                  styles.heroCard,
                  {
                    backgroundColor: heroCardBg,
                    borderColor: heroCardBorder,
                  },
                ]}
              >
                <View style={styles.heroTopRow}>
                  <View style={styles.heroLabelPill}>
                    <Ionicons name="sparkles" size={12} color="#FBF8F1" />
                    <Text style={styles.heroLabelText}>TODAY&apos;S AI FIT</Text>
                  </View>
                </View>

                <Text style={styles.heroEmptyTitle}>
                  Create your first outfit
                </Text>
                <Text style={styles.heroSub}>
                  Put together pieces from your wardrobe to feature your daily fit
                  right here.
                </Text>

                <Pressable
                  onPress={() => router.push("/create-outfit")}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.wearTodayButton,
                    pressed && styles.pressed,
                  ]}
                >
                  <Ionicons name="add-circle-outline" size={16} color="#4D2699" />
                  <Text style={styles.wearTodayText}>Create outfit</Text>
                </Pressable>
              </View>
            )}
          </SkeletonCrossfade>
        </FadeInUp>

        {/* 4. Recent outfits */}
        <FadeInUp delay={120}>
          <SkeletonCrossfade
            isLoading={showOutfitsLoading}
            showSkeleton={showOutfitsSkeleton}
            accessibilityLabel="Loading recent outfits"
            style={showOutfitsLoading ? styles.outfitsPlaceholder : undefined}
            skeleton={
              <View>
                <SectionHeaderSkeleton />
                <View style={[styles.hList, styles.skeletonRow]}>
                  <OutfitCardSkeleton width={248} />
                  <OutfitCardSkeleton width={170} />
                </View>
              </View>
            }
          >
            <HomeSectionHeader
              title="Recent outfits"
              count={outfits.length}
              actionLabel="See all"
              onAction={() => router.navigate("/outfits")}
            />

            {outfitsError && recentOutfits.length === 0 ? (
              <View
                style={[
                  styles.emptyCard,
                  { backgroundColor: colors.surface, borderColor: colors.danger },
                ]}
              >
                <Text style={[styles.emptyTitle, { color: colors.text }]}>
                  Could not load outfits
                </Text>
                <Text style={[styles.emptySub, { color: colors.textMuted }]}>
                  {outfitsError}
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
            ) : recentOutfits.length > 0 ? (
              <FlatList
                horizontal
                data={recentOutfits}
                keyExtractor={(outfit) => outfit.id}
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.hList}
                renderItem={({ item: outfit, index }) => {
                  const pieces = resolvePieces(outfit);
                  const isFeatured = index === 0;

                  if (isFeatured) {
                    const stackPieces = pieces.slice(0, 4);
                    return (
                      <Pressable
                        onPress={() =>
                          router.push({
                            pathname: "/outfit/[id]",
                            params: { id: outfit.id },
                          })
                        }
                        style={({ pressed }) => [
                          styles.featuredOutfitCard,
                          {
                            backgroundColor: colors.surface,
                            borderColor: colors.border,
                          },
                          pressed && styles.cardPressed,
                        ]}
                      >
                        <View style={styles.featuredTopRow}>
                          <View style={styles.stackedThumbs}>
                            {stackPieces.length > 0 ? (
                              stackPieces.map((piece, pieceIdx) => (
                                <View
                                  key={piece.id}
                                  style={[
                                    styles.stackedThumbWrap,
                                    {
                                      borderColor: colors.surface,
                                      marginLeft: pieceIdx === 0 ? 0 : -12,
                                      zIndex: stackPieces.length - pieceIdx,
                                    },
                                  ]}
                                >
                                  <PieceThumbnail
                                    item={piece}
                                    size={42}
                                    radius={12}
                                    iconSize={18}
                                  />
                                </View>
                              ))
                            ) : (
                              <View
                                style={[
                                  styles.emptyMiniThumb,
                                  { backgroundColor: colors.surfaceAlt },
                                ]}
                              >
                                <Ionicons
                                  name="albums-outline"
                                  size={18}
                                  color={colors.textMuted}
                                />
                              </View>
                            )}
                          </View>

                          <View
                            style={[
                              styles.wornPill,
                              { backgroundColor: colors.glassActive },
                            ]}
                          >
                            <Text
                              style={[styles.wornText, { color: colors.primary }]}
                            >
                              Worn 3x
                            </Text>
                          </View>
                        </View>

                        <View style={styles.outfitCardMeta}>
                          <Text
                            style={[styles.featuredOutfitTitle, { color: colors.text }]}
                            numberOfLines={1}
                          >
                            {outfit.name}
                          </Text>
                          <Text
                            style={[
                              styles.outfitMetaText,
                              { color: colors.textMuted },
                            ]}
                            numberOfLines={1}
                          >
                            Created yesterday · {pieces.length}{" "}
                            {pieces.length === 1 ? "item" : "items"}
                          </Text>
                        </View>
                      </Pressable>
                    );
                  }

                  const compactPieces = pieces.slice(0, 3);
                  return (
                    <Pressable
                      onPress={() =>
                        router.push({
                          pathname: "/outfit/[id]",
                          params: { id: outfit.id },
                        })
                      }
                      style={({ pressed }) => [
                        styles.compactOutfitCard,
                        {
                          backgroundColor: colors.surface,
                          borderColor: colors.border,
                        },
                        pressed && styles.cardPressed,
                      ]}
                    >
                      <View style={styles.compactThumbsRow}>
                        {compactPieces.length > 0 ? (
                          compactPieces.map((piece) => (
                            <PieceThumbnail
                              key={piece.id}
                              item={piece}
                              size={40}
                              radius={11}
                              iconSize={17}
                            />
                          ))
                        ) : (
                          <View
                            style={[
                              styles.emptyMiniThumb,
                              { backgroundColor: colors.surfaceAlt },
                            ]}
                          >
                            <Ionicons
                              name="albums-outline"
                              size={18}
                              color={colors.textMuted}
                            />
                          </View>
                        )}
                      </View>

                      <View style={styles.outfitCardMeta}>
                        <Text
                          style={[styles.compactOutfitTitle, { color: colors.text }]}
                          numberOfLines={1}
                        >
                          {outfit.name}
                        </Text>
                        <Text
                          style={[styles.outfitMetaText, { color: colors.textMuted }]}
                          numberOfLines={1}
                        >
                          {outfit.occasion} · {pieces.length}{" "}
                          {pieces.length === 1 ? "item" : "items"}
                        </Text>
                      </View>
                    </Pressable>
                  );
                }}
              />
            ) : (
              <Pressable
                onPress={() => router.push("/create-outfit")}
                style={[
                  styles.emptyCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.emptyTitle, { color: colors.text }]}>
                  No outfits yet
                </Text>
                <Text style={[styles.emptySub, { color: colors.textMuted }]}>
                  Tap to create your first outfit from your wardrobe
                </Text>
              </Pressable>
            )}
          </SkeletonCrossfade>
        </FadeInUp>

        {/* 5. Recently added */}
        <FadeInUp delay={180}>
          <SkeletonCrossfade
            isLoading={showItemsLoading}
            showSkeleton={showItemsSkeleton}
            accessibilityLabel="Loading recent items"
            style={showItemsLoading ? styles.itemsPlaceholder : undefined}
            skeleton={
              <View>
                <SectionHeaderSkeleton />
                <View style={[styles.hList, styles.skeletonRow]}>
                  <ItemCardSkeleton width={162} />
                  <ItemCardSkeleton width={162} />
                  <ItemCardSkeleton width={162} />
                </View>
              </View>
            }
          >
            <HomeSectionHeader
              title="Recently added"
              count={items.length}
              actionLabel="+ Add"
              actionPill
              onAction={() => router.push("/add-item")}
            />

            {itemsError && recentItems.length === 0 ? (
              <View
                style={[
                  styles.emptyCard,
                  { backgroundColor: colors.surface, borderColor: colors.danger },
                ]}
              >
                <Text style={[styles.emptyTitle, { color: colors.text }]}>
                  Could not load wardrobe
                </Text>
                <Text style={[styles.emptySub, { color: colors.textMuted }]}>
                  {itemsError}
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
            ) : recentItems.length > 0 ? (
              <FlatList
                horizontal
                data={recentItems}
                keyExtractor={(item) => item.id}
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.hList}
                renderItem={({ item, index }) => {
                  const isLiked = Boolean(likedItemIds[item.id]);
                  const addedLabel =
                    RECENT_ADDED_LABELS[index] ?? "Added recently";

                  return (
                    <Pressable
                      onPress={() =>
                        router.push({
                          pathname: "/item/[id]",
                          params: { id: item.id },
                        })
                      }
                      style={({ pressed }) => [
                        styles.recentItemCard,
                        {
                          backgroundColor: colors.surface,
                          borderColor: colors.border,
                        },
                        pressed && styles.cardPressed,
                      ]}
                    >
                      <View
                        style={[
                          styles.recentItemMedia,
                          { backgroundColor: item.color },
                        ]}
                      >
                        {item.imageUri ? (
                          <FadeInImage
                            uri={item.imageUri}
                            resizeMode="cover"
                            fallback={
                              <View style={styles.fallbackCenter}>
                                <Ionicons
                                  name={CATEGORY_ICONS[item.category]}
                                  size={38}
                                  color="rgba(0,0,0,0.34)"
                                />
                              </View>
                            }
                          />
                        ) : (
                          <Ionicons
                            name={CATEGORY_ICONS[item.category]}
                            size={38}
                            color="rgba(0,0,0,0.34)"
                          />
                        )}

                        <Pressable
                          onPress={() => toggleLikedItem(item.id)}
                          hitSlop={8}
                          accessibilityRole="button"
                          accessibilityLabel={
                            isLiked ? "Unlike item" : "Like item"
                          }
                          style={({ pressed }) => [
                            styles.heartButton,
                            pressed && styles.pressed,
                          ]}
                        >
                          <Ionicons
                            name={isLiked ? "heart" : "heart-outline"}
                            size={15}
                            color={isLiked ? colors.danger : "#FFFFFF"}
                          />
                        </Pressable>
                      </View>

                      <View style={styles.recentItemInfo}>
                        <Text
                          style={[styles.recentItemName, { color: colors.text }]}
                          numberOfLines={1}
                        >
                          {item.name}
                        </Text>
                        <Text
                          style={[
                            styles.recentItemMeta,
                            { color: colors.textMuted },
                          ]}
                          numberOfLines={1}
                        >
                          {item.category} · Unbranded
                        </Text>
                        <Text
                          style={[
                            styles.recentItemAge,
                            { color: colors.primary },
                          ]}
                          numberOfLines={1}
                        >
                          {addedLabel}
                        </Text>
                      </View>
                    </Pressable>
                  );
                }}
              />
            ) : (
              <Pressable
                onPress={() => router.push("/add-item")}
                style={[
                  styles.emptyCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.emptyTitle, { color: colors.text }]}>
                  Your wardrobe is empty
                </Text>
                <Text style={[styles.emptySub, { color: colors.textMuted }]}>
                  Tap to add your first piece of clothing
                </Text>
              </Pressable>
            )}
          </SkeletonCrossfade>
        </FadeInUp>

        {/* 6. Style insights */}
        <FadeInUp delay={240}>
          <HomeSectionHeader title="Style insights" />
          <View style={styles.insightsRow}>
            <View
              style={[
                styles.insightCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View
                style={[
                  styles.insightIcon,
                  { backgroundColor: colors.glassActive },
                ]}
              >
                <Ionicons
                  name="flame-outline"
                  size={16}
                  color={colors.primary}
                />
              </View>
              <Text style={[styles.insightLabel, { color: colors.textMuted }]}>
                MOST WORN
              </Text>
              <Text
                style={[styles.insightValue, { color: colors.text }]}
                numberOfLines={1}
              >
                {recentItems[0]?.name ?? "White Tee"}
              </Text>
              <Text style={[styles.insightSub, { color: colors.primary }]}>
                3x this week
              </Text>
            </View>

            <View
              style={[
                styles.insightCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View
                style={[
                  styles.insightIcon,
                  { backgroundColor: colors.glassActive },
                ]}
              >
                <Ionicons
                  name="time-outline"
                  size={16}
                  color={colors.primary}
                />
              </View>
              <Text style={[styles.insightLabel, { color: colors.textMuted }]}>
                LEAST WORN
              </Text>
              <Text
                style={[styles.insightValue, { color: colors.text }]}
                numberOfLines={1}
              >
                {items.length > 1 ? items[0].name : "Wool Coat"}
              </Text>
              <Text style={[styles.insightSub, { color: colors.textMuted }]}>
                0x this week
              </Text>
            </View>

            <View
              style={[
                styles.insightCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View
                style={[
                  styles.insightIcon,
                  { backgroundColor: colors.glassActive },
                ]}
              >
                <Ionicons
                  name="color-palette-outline"
                  size={16}
                  color={colors.primary}
                />
              </View>
              <Text style={[styles.insightLabel, { color: colors.textMuted }]}>
                MOOD
              </Text>
              <Text
                style={[styles.insightValue, { color: colors.text }]}
                numberOfLines={1}
              >
                Effortless
              </Text>
              <Text
                style={[styles.insightSub, { color: colors.textMuted }]}
                numberOfLines={1}
              >
                {dominantColorLabel}
              </Text>
            </View>
          </View>
        </FadeInUp>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { gap: 22 },
  topSection: {
    paddingHorizontal: 16,
    gap: 14,
  },
  weatherPill: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    maxWidth: "100%",
  },
  weatherText: {
    fontSize: 12,
    fontWeight: "600",
    flexShrink: 1,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  avatarButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontSize: 18,
    fontWeight: "800",
  },
  brandBlock: {
    flex: 1,
    gap: 1,
  },
  greeting: {
    fontSize: 13,
    fontWeight: "600",
  },
  brandTitle: {
    fontSize: 26,
    fontWeight: "900",
    letterSpacing: 1.4,
    lineHeight: 29,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  heroPlaceholder: {
    minHeight: 196,
  },
  heroCard: {
    marginHorizontal: 16,
    borderRadius: 24,
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
  heroTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  heroLabelPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(255, 255, 255, 0.16)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  heroLabelText: {
    color: "#FBF8F1",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.9,
  },
  matchBadge: {
    backgroundColor: "rgba(240, 198, 96, 0.24)",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  matchBadgeText: {
    color: "#FCE196",
    fontSize: 11,
    fontWeight: "800",
  },
  heroBody: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  heroTextCol: {
    flex: 1,
    gap: 4,
  },
  heroTitle: {
    color: "#FBF8F1",
    fontSize: 21,
    fontWeight: "800",
    lineHeight: 25,
  },
  heroEmptyTitle: {
    color: "#FBF8F1",
    fontSize: 20,
    fontWeight: "800",
  },
  heroSub: {
    color: "rgba(251, 248, 241, 0.78)",
    fontSize: 13,
    lineHeight: 18,
  },
  wearTodayButton: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 10,
    backgroundColor: "#FBF8F1",
    borderRadius: 999,
    paddingHorizontal: 15,
    paddingVertical: 9,
  },
  wearTodayText: {
    color: "#4D2699",
    fontSize: 13,
    fontWeight: "800",
  },
  collageStage: {
    width: 144,
    height: 138,
    position: "relative",
    justifyContent: "center",
    alignItems: "center",
  },
  collageCard: {
    width: 66,
    height: 88,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: "rgba(251, 248, 241, 0.88)",
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  collageSingle: {
    width: 92,
    height: 116,
    transform: [{ rotate: "-4deg" }],
  },
  collageBackLeft: {
    position: "absolute",
    top: 8,
    left: 6,
    transform: [{ rotate: "-9deg" }],
    zIndex: 1,
  },
  collageBackRight: {
    position: "absolute",
    top: 6,
    right: 6,
    transform: [{ rotate: "8deg" }],
    zIndex: 2,
  },
  collageFrontCenter: {
    position: "absolute",
    bottom: 4,
    left: 39,
    transform: [{ rotate: "-2deg" }],
    zIndex: 3,
  },
  collageTag: {
    position: "absolute",
    left: 4,
    right: 4,
    bottom: 4,
    backgroundColor: "rgba(21, 18, 21, 0.74)",
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  collageTagText: {
    color: "#FBF8F1",
    fontSize: 9,
    fontWeight: "700",
    textAlign: "center",
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  sectionTitleGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
  },
  countBadge: {
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  countBadgeText: {
    fontSize: 12,
    fontWeight: "700",
  },
  seeAll: {
    fontSize: 13,
    fontWeight: "600",
  },
  headerAddPill: {
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  headerAddText: {
    fontSize: 13,
    fontWeight: "700",
  },
  hList: {
    paddingHorizontal: 16,
    gap: 12,
  },
  skeletonRow: {
    flexDirection: "row",
  },
  itemsPlaceholder: {
    minHeight: 248,
  },
  outfitsPlaceholder: {
    minHeight: 196,
  },
  featuredOutfitCard: {
    width: 248,
    minHeight: 146,
    borderRadius: 20,
    borderWidth: 1,
    padding: 14,
    justifyContent: "space-between",
  },
  featuredTopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
  },
  stackedThumbs: {
    flexDirection: "row",
    alignItems: "center",
  },
  stackedThumbWrap: {
    borderWidth: 2,
    borderRadius: 14,
    overflow: "hidden",
  },
  wornPill: {
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  wornText: {
    fontSize: 11,
    fontWeight: "700",
  },
  compactOutfitCard: {
    width: 172,
    minHeight: 146,
    borderRadius: 20,
    borderWidth: 1,
    padding: 14,
    justifyContent: "space-between",
  },
  compactThumbsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  thumbBase: {
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  emptyMiniThumb: {
    width: 40,
    height: 40,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  outfitCardMeta: {
    gap: 3,
    marginTop: 14,
  },
  featuredOutfitTitle: {
    fontSize: 16,
    fontWeight: "800",
  },
  compactOutfitTitle: {
    fontSize: 14,
    fontWeight: "700",
  },
  outfitMetaText: {
    fontSize: 12,
  },
  recentItemCard: {
    width: 162,
    borderRadius: 18,
    borderWidth: 1,
    overflow: "hidden",
  },
  recentItemMedia: {
    height: 142,
    alignItems: "center",
    justifyContent: "center",
  },
  heartButton: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "rgba(0, 0, 0, 0.38)",
    alignItems: "center",
    justifyContent: "center",
  },
  recentItemInfo: {
    padding: 12,
    gap: 2,
  },
  recentItemName: {
    fontSize: 14,
    fontWeight: "700",
  },
  recentItemMeta: {
    fontSize: 12,
  },
  recentItemAge: {
    fontSize: 11,
    fontWeight: "600",
    marginTop: 2,
  },
  insightsRow: {
    flexDirection: "row",
    paddingHorizontal: 16,
    gap: 10,
  },
  insightCard: {
    flex: 1,
    borderRadius: 18,
    borderWidth: 1,
    padding: 12,
    gap: 4,
  },
  insightIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  insightLabel: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.6,
  },
  insightValue: {
    fontSize: 14,
    fontWeight: "800",
  },
  insightSub: {
    fontSize: 11,
    fontWeight: "600",
  },
  fallbackCenter: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyCard: {
    marginHorizontal: 16,
    borderWidth: 1,
    borderRadius: 18,
    padding: 16,
    gap: 6,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: "700",
  },
  emptySub: {
    fontSize: 13,
  },
  retryButton: {
    alignSelf: "flex-start",
    marginTop: 4,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
  },
  retryText: {
    fontSize: 13,
    fontWeight: "700",
  },
  pressed: {
    opacity: 0.8,
  },
  cardPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.98 }],
  },
});
