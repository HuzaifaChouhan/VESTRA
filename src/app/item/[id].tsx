import { Ionicons } from "@expo/vector-icons";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import {
  Alert,
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ItemDetailSkeleton } from "@/components/CardSkeletons";
import { ItemForm, type ItemFormValues } from "@/components/ItemForm";
import {
  FadeInImage,
  SkeletonCrossfade,
  useDelayedLoading,
} from "@/components/Skeleton";
import {
  CATEGORY_ICONS,
  ITEM_IMAGE_BG,
  ITEM_IMAGE_BORDER,
  formatOptionLabel,
  getItemDisplayColor,
} from "@/constants/itemOptions";
import { RADIUS } from "@/constants/radius";
import { formatCategoryLabel } from "@/constants/wardrobe";
import { useTheme } from "@/theme/ThemeProvider";
import { useWardrobe } from "@/wardrobe/WardrobeProvider";

const SHEET_OVERLAP = 28;
const BOTTOM_BAR_HEIGHT = 76;

export default function ItemDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { height: screenHeight } = useWindowDimensions();
  const {
    items,
    isLoading,
    error,
    refreshItems,
    updateItem,
    deleteItem,
    toggleFavorite,
  } = useWardrobe();

  const [isEditing, setIsEditing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [heroImageLoaded, setHeroImageLoaded] = useState(false);
  const scrollY = useRef(new Animated.Value(0)).current;

  const item = items.find((entry) => entry.id === id);
  const showLoading = !item && isLoading && !isDeleting;
  const showSkeleton = useDelayedLoading(showLoading);

  if (!item && !showLoading) {
    if (isDeleting) {
      return <View style={[styles.container, { backgroundColor: colors.background }]} />;
    }

    if (error) {
      return (
        <View style={[styles.emptyContainer, { backgroundColor: colors.background }]}>
          <Stack.Screen options={{ headerShown: true, title: "Item" }} />
          <Ionicons name="cloud-offline-outline" size={44} color={colors.danger} />
          <Text style={[styles.emptyTitle, { color: colors.text }]}>
            Could not load item
          </Text>
          <Text style={[styles.emptyText, { color: colors.textMuted }]}>{error}</Text>
          <Pressable
            onPress={() => void refreshItems()}
            style={({ pressed }) => [
              styles.backButton,
              { backgroundColor: colors.primary },
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.backButtonText, { color: colors.onPrimary }]}>
              Retry
            </Text>
          </Pressable>
        </View>
      );
    }

    return (
      <View style={[styles.emptyContainer, { backgroundColor: colors.background }]}>
        <Stack.Screen options={{ headerShown: true, title: "Item" }} />
        <Ionicons name="shirt-outline" size={44} color={colors.textMuted} />
        <Text style={[styles.emptyTitle, { color: colors.text }]}>Item not found</Text>
        <Text style={[styles.emptyText, { color: colors.textMuted }]}>
          This item may have been removed from your wardrobe.
        </Text>
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [
            styles.backButton,
            { backgroundColor: colors.primary },
            pressed && styles.pressed,
          ]}
        >
          <Text style={[styles.backButtonText, { color: colors.onPrimary }]}>Go back</Text>
        </Pressable>
      </View>
    );
  }

  async function performDelete() {
    if (!item || isDeleting) return;
    setIsDeleting(true);
    try {
      await deleteItem(item.id);
      router.back();
    } catch (err) {
      setIsDeleting(false);
      Alert.alert(
        "Could not delete item",
        err instanceof Error ? err.message : "Please try again."
      );
    }
  }

  function confirmDelete() {
    if (!item || isDeleting) return;
    if (Platform.OS === "web") {
      if (window.confirm(`Remove "${item.name}" from your wardrobe?`)) {
        void performDelete();
      }
      return;
    }

    Alert.alert("Delete item", `Remove "${item.name}" from your wardrobe?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => void performDelete() },
    ]);
  }

  async function handleSave(values: ItemFormValues) {
    if (!item) return;
    await updateItem(item.id, values);
    setIsEditing(false);
  }

  if (isEditing && item) {
    return (
      <>
        <Stack.Screen options={{ headerShown: true, title: "Edit item" }} />
        <ItemForm
          key={item.id}
          initialItem={item}
          submitLabel="Save changes"
          onSubmit={handleSave}
          onCancel={() => setIsEditing(false)}
          enableBackgroundRemoval
        />
      </>
    );
  }

  const heroHeight = Math.round(screenHeight * 0.62);
  const initialSheetTop = heroHeight - SHEET_OVERLAP;
  const bottomBarPad = Math.max(insets.bottom, 14);
  const floatingTop = insets.top + 12;

  const floatingBtnStyle = {
    backgroundColor: isDark ? "rgba(30, 26, 30, 0.82)" : "rgba(253, 251, 247, 0.92)",
    borderColor: colors.border,
  };

  const heroScale = scrollY.interpolate({
    inputRange: [-120, 0, heroHeight],
    outputRange: [1.06, 1, 0.96],
    extrapolate: "clamp",
  });

  const heroDimOpacity = scrollY.interpolate({
    inputRange: [0, heroHeight * 0.7],
    outputRange: [0, 0.28],
    extrapolate: "clamp",
  });

  return (
    <>
      <Stack.Screen options={{ headerShown: false, title: item?.name ?? "Item" }} />
      <SkeletonCrossfade
        fill
        isLoading={showLoading}
        showSkeleton={showSkeleton}
        accessibilityLabel="Loading item details"
        style={{ backgroundColor: colors.background }}
        skeleton={<ItemDetailSkeleton />}
      >
        {item ? (
          <View style={[styles.container, { backgroundColor: colors.background }]}>
            {/* Pinned top edge-to-edge hero image */}
            <Animated.View
              style={[
                styles.hero,
                {
                  height: heroHeight,
                  backgroundColor:
                    item.imageUri && heroImageLoaded
                      ? ITEM_IMAGE_BG
                      : colors.surfaceAlt,
                  borderBottomWidth: item.imageUri && heroImageLoaded ? 1 : 0,
                  borderBottomColor: ITEM_IMAGE_BORDER,
                  transform: [{ scale: heroScale }],
                },
              ]}
            >
              {item.imageUri ? (
                <FadeInImage
                  uri={item.imageUri}
                  resizeMode="contain"
                  onLoadStateChange={setHeroImageLoaded}
                  containerStyle={{
                    paddingHorizontal: 20,
                    paddingTop: floatingTop + 48,
                    paddingBottom: SHEET_OVERLAP + 12,
                  }}
                  fallback={
                    <View style={styles.heroFallbackCenter}>
                      <Ionicons
                        name={CATEGORY_ICONS[item.category]}
                        size={84}
                        color={colors.textMuted}
                      />
                    </View>
                  }
                />
              ) : (
                <Ionicons
                  name={CATEGORY_ICONS[item.category]}
                  size={84}
                  color={colors.textMuted}
                />
              )}
              <Animated.View
                pointerEvents="none"
                style={[
                  StyleSheet.absoluteFill,
                  styles.heroDim,
                  { opacity: heroDimOpacity },
                ]}
              />
            </Animated.View>

      {/* Scrollable bottom sheet overlapping the fixed hero */}
      <Animated.ScrollView
        style={StyleSheet.absoluteFill}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: initialSheetTop },
        ]}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: true }
        )}
      >
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              minHeight: screenHeight - initialSheetTop,
              paddingBottom: BOTTOM_BAR_HEIGHT + bottomBarPad + 24,
            },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: colors.border }]} />

          {(() => {
            const categoryLabel = formatCategoryLabel(item.category);
            const typeLabel = item.type?.trim()
              ? formatOptionLabel(item.type)
              : null;
            const displayColor = getItemDisplayColor(item);

            return (
              <>
                <Text style={[styles.eyebrow, { color: colors.textMuted }]}>
                  {typeLabel
                    ? `${categoryLabel.toUpperCase()} · ${typeLabel.toUpperCase()}`
                    : categoryLabel.toUpperCase()}
                </Text>
                <Text style={[styles.name, { color: colors.text }]}>{item.name}</Text>

                {/* Color showcase */}
                <View style={styles.colorSection}>
                  <View style={styles.colorHeader}>
                    <Text style={[styles.colorLabel, { color: colors.textMuted }]}>
                      Color
                    </Text>
                    <Text style={[styles.colorValue, { color: colors.text }]}>
                      {item.colorName}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.swatchRing,
                      { borderColor: colors.text },
                    ]}
                  >
                    <View
                      style={[
                        styles.swatchFill,
                        { backgroundColor: displayColor, borderColor: colors.border },
                      ]}
                    />
                  </View>
                </View>

                {/* Details card */}
                <View
                  style={[
                    styles.detailsCard,
                    { backgroundColor: colors.background, borderColor: colors.border },
                  ]}
                >
                  <View style={styles.detailRow}>
                    <View style={styles.detailLeft}>
                      <Ionicons
                        name={CATEGORY_ICONS[item.category]}
                        size={20}
                        color={colors.textMuted}
                      />
                      <Text style={[styles.detailLabel, { color: colors.textMuted }]}>
                        Category
                      </Text>
                    </View>
                    <Text style={[styles.detailValue, { color: colors.text }]}>
                      {categoryLabel}
                    </Text>
                  </View>

                  {typeLabel && (
                    <>
                      <View style={[styles.divider, { backgroundColor: colors.border }]} />
                      <View style={styles.detailRow}>
                        <View style={styles.detailLeft}>
                          <Ionicons
                            name="pricetag-outline"
                            size={19}
                            color={colors.textMuted}
                          />
                          <Text style={[styles.detailLabel, { color: colors.textMuted }]}>
                            Type
                          </Text>
                        </View>
                        <Text style={[styles.detailValue, { color: colors.text }]}>
                          {typeLabel}
                        </Text>
                      </View>
                    </>
                  )}

                  <View style={[styles.divider, { backgroundColor: colors.border }]} />

                  <View style={styles.detailRow}>
                    <View style={styles.detailLeft}>
                      <View
                        style={[
                          styles.colorDot,
                          { backgroundColor: displayColor, borderColor: colors.border },
                        ]}
                      />
                      <Text style={[styles.detailLabel, { color: colors.textMuted }]}>
                        Color
                      </Text>
                    </View>
                    <Text style={[styles.detailValue, { color: colors.text }]}>
                      {item.colorName}
                    </Text>
                  </View>

                  {item.style.length > 0 && (
                    <>
                      <View style={[styles.divider, { backgroundColor: colors.border }]} />
                      <View style={styles.detailRow}>
                        <View style={styles.detailLeft}>
                          <Ionicons
                            name="sparkles-outline"
                            size={19}
                            color={colors.textMuted}
                          />
                          <Text style={[styles.detailLabel, { color: colors.textMuted }]}>
                            Style
                          </Text>
                        </View>
                        <Text style={[styles.detailValue, { color: colors.text }]}>
                          {item.style.map(formatOptionLabel).join(", ")}
                        </Text>
                      </View>
                    </>
                  )}

                  {item.season.length > 0 && (
                    <>
                      <View style={[styles.divider, { backgroundColor: colors.border }]} />
                      <View style={styles.detailRow}>
                        <View style={styles.detailLeft}>
                          <Ionicons
                            name="sunny-outline"
                            size={19}
                            color={colors.textMuted}
                          />
                          <Text style={[styles.detailLabel, { color: colors.textMuted }]}>
                            Season
                          </Text>
                        </View>
                        <Text style={[styles.detailValue, { color: colors.text }]}>
                          {item.season.map(formatOptionLabel).join(", ")}
                        </Text>
                      </View>
                    </>
                  )}

                  {item.brand?.trim() && (
                    <>
                      <View style={[styles.divider, { backgroundColor: colors.border }]} />
                      <View style={styles.detailRow}>
                        <View style={styles.detailLeft}>
                          <Ionicons
                            name="ribbon-outline"
                            size={19}
                            color={colors.textMuted}
                          />
                          <Text style={[styles.detailLabel, { color: colors.textMuted }]}>
                            Brand
                          </Text>
                        </View>
                        <Text style={[styles.detailValue, { color: colors.text }]}>
                          {item.brand}
                        </Text>
                      </View>
                    </>
                  )}

                  {item.size?.trim() && (
                    <>
                      <View style={[styles.divider, { backgroundColor: colors.border }]} />
                      <View style={styles.detailRow}>
                        <View style={styles.detailLeft}>
                          <Ionicons
                            name="resize-outline"
                            size={19}
                            color={colors.textMuted}
                          />
                          <Text style={[styles.detailLabel, { color: colors.textMuted }]}>
                            Size
                          </Text>
                        </View>
                        <Text style={[styles.detailValue, { color: colors.text }]}>
                          {item.size}
                        </Text>
                      </View>
                    </>
                  )}

                  {item.notes?.trim() && (
                    <>
                      <View style={[styles.divider, { backgroundColor: colors.border }]} />
                      <View style={styles.notesBlock}>
                        <View style={styles.detailLeft}>
                          <Ionicons
                            name="document-text-outline"
                            size={19}
                            color={colors.textMuted}
                          />
                          <Text style={[styles.detailLabel, { color: colors.textMuted }]}>
                            Notes
                          </Text>
                        </View>
                        <Text style={[styles.notesValue, { color: colors.text }]}>
                          {item.notes}
                        </Text>
                      </View>
                    </>
                  )}
                </View>
              </>
            );
          })()}
        </View>
      </Animated.ScrollView>

      {/* Pinned circular floating top corner buttons */}
      <View
        pointerEvents="box-none"
        style={[styles.topBar, { top: floatingTop }]}
      >
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={({ pressed }) => [
            styles.circleButton,
            floatingBtnStyle,
            pressed && styles.pressed,
          ]}
        >
          <Ionicons name="chevron-back" size={22} color={colors.text} />
        </Pressable>

        <View style={styles.topRightActions}>
          <Pressable
            onPress={() => void toggleFavorite(item.id)}
            accessibilityRole="button"
            accessibilityLabel={
              item.isFavorite ? "Remove from favorites" : "Add to favorites"
            }
            accessibilityState={{ selected: Boolean(item.isFavorite) }}
            style={({ pressed }) => [
              styles.circleButton,
              floatingBtnStyle,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons
              name={item.isFavorite ? "heart" : "heart-outline"}
              size={20}
              color={item.isFavorite ? "#EE5D6C" : colors.text}
            />
          </Pressable>

          <Pressable
            onPress={() => setIsEditing(true)}
            accessibilityRole="button"
            accessibilityLabel="Edit item"
            style={({ pressed }) => [
              styles.circleButton,
              floatingBtnStyle,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons name="create-outline" size={20} color={colors.text} />
          </Pressable>

          <Pressable
            onPress={confirmDelete}
            accessibilityRole="button"
            accessibilityLabel="Delete item"
            style={({ pressed }) => [
              styles.circleButton,
              floatingBtnStyle,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons name="trash-outline" size={20} color={colors.danger} />
          </Pressable>
        </View>
      </View>

      {/* Pinned bottom action bar */}
      <View
        style={[
          styles.bottomBar,
          {
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
            paddingBottom: bottomBarPad,
          },
        ]}
      >
        <Pressable
          onPress={confirmDelete}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.deleteButton,
            { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
            pressed && styles.pressed,
          ]}
        >
          <Ionicons name="trash-outline" size={19} color={colors.danger} />
          <Text style={[styles.deleteButtonText, { color: colors.danger }]}>
            Delete
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setIsEditing(true)}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.primaryButton,
            { backgroundColor: colors.primary },
            pressed && styles.pressed,
          ]}
        >
          <Ionicons name="create-outline" size={20} color={colors.onPrimary} />
          <Text style={[styles.primaryButtonText, { color: colors.onPrimary }]}>
            Edit item
          </Text>
        </Pressable>
      </View>
    </View>
        ) : null}
      </SkeletonCrossfade>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  hero: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  heroDim: {
    backgroundColor: "#000000",
  },
  heroFallbackCenter: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  topBar: {
    position: "absolute",
    left: 16,
    right: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  topRightActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  circleButton: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    elevation: 4,
    shadowColor: "#000",
    shadowOpacity: 0.14,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  scrollContent: {
    flexGrow: 1,
  },
  sheet: {
    flex: 1,
    borderTopLeftRadius: RADIUS.sharp,
    borderTopRightRadius: RADIUS.sharp,
    borderTopWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: RADIUS.pill,
    alignSelf: "center",
    marginBottom: 16,
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1,
  },
  name: {
    fontSize: 28,
    fontWeight: "800",
    letterSpacing: -0.3,
    marginTop: 4,
  },
  colorSection: {
    marginTop: 20,
    gap: 10,
  },
  colorHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  colorLabel: {
    fontSize: 14,
    fontWeight: "600",
  },
  colorValue: {
    fontSize: 14,
    fontWeight: "700",
  },
  swatchRing: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.pill,
    borderWidth: 2,
    padding: 3,
    alignItems: "center",
    justifyContent: "center",
  },
  swatchFill: {
    width: "100%",
    height: "100%",
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  detailsCard: {
    marginTop: 22,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    overflow: "hidden",
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  detailLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  detailLabel: {
    fontSize: 14,
    fontWeight: "600",
  },
  detailValue: {
    fontSize: 15,
    fontWeight: "700",
    flexShrink: 1,
    textAlign: "right",
  },
  colorDot: {
    width: 20,
    height: 20,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  notesBlock: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 8,
  },
  notesValue: {
    fontSize: 14,
    lineHeight: 20,
  },
  divider: {
    height: 1,
  },
  bottomBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  primaryButton: {
    flex: 1,
    height: 52,
    borderRadius: RADIUS.pill,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  primaryButtonText: {
    fontSize: 16,
    fontWeight: "700",
  },
  deleteButton: {
    height: 52,
    paddingHorizontal: 18,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  deleteButtonText: {
    fontSize: 15,
    fontWeight: "700",
  },
  pressed: {
    opacity: 0.85,
  },
  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "700",
    marginTop: 4,
  },
  emptyText: {
    fontSize: 14,
    textAlign: "center",
  },
  backButton: {
    marginTop: 12,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: RADIUS.pill,
  },
  backButtonText: {
    fontSize: 15,
    fontWeight: "700",
  },
});
