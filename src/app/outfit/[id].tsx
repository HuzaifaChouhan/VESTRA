import { Ionicons } from "@expo/vector-icons";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { OutfitDetailSkeleton } from "@/components/CardSkeletons";
import { OutfitForm, type OutfitFormValues } from "@/components/OutfitForm";
import {
  FadeInImage,
  SkeletonCrossfade,
  useDelayedLoading,
} from "@/components/Skeleton";
import {
  CATEGORY_ICONS,
  ITEM_IMAGE_BG,
  ITEM_IMAGE_BORDER,
  formatItemKindLabel,
  getItemDisplayColor,
} from "@/constants/itemOptions";
import { RADIUS } from "@/constants/radius";
import { useOutfits } from "@/outfits/OutfitsProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { useWardrobe } from "@/wardrobe/WardrobeProvider";

export default function OutfitDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const {
    outfits,
    isLoading: outfitsLoading,
    error: outfitsError,
    refreshOutfits,
    updateOutfit,
    deleteOutfit,
    toggleFavorite,
  } = useOutfits();
  const { items: wardrobeItems, isLoading: wardrobeLoading } = useWardrobe();

  const [isEditing, setIsEditing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const outfit = outfits.find((entry) => entry.id === id);
  const showLoading =
    (!outfit && outfitsLoading && !isDeleting) ||
    (Boolean(outfit) && wardrobeLoading && wardrobeItems.length === 0);
  const showSkeleton = useDelayedLoading(showLoading);

  if (!outfit && !showLoading) {
    if (isDeleting) {
      return <View style={[styles.container, { backgroundColor: colors.background }]} />;
    }

    if (outfitsError) {
      return (
        <View style={[styles.emptyContainer, { backgroundColor: colors.background }]}>
          <Stack.Screen options={{ title: "Outfit" }} />
          <Ionicons name="cloud-offline-outline" size={44} color={colors.danger} />
          <Text style={[styles.emptyTitle, { color: colors.text }]}>
            Could not load outfit
          </Text>
          <Text style={[styles.emptyText, { color: colors.textMuted }]}>
            {outfitsError}
          </Text>
          <Pressable
            onPress={() => void refreshOutfits()}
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
        <Stack.Screen options={{ title: "Outfit" }} />
        <Ionicons name="albums-outline" size={44} color={colors.textMuted} />
        <Text style={[styles.emptyTitle, { color: colors.text }]}>Outfit not found</Text>
        <Text style={[styles.emptyText, { color: colors.textMuted }]}>
          This outfit may have been deleted.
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

  const pieces = outfit
    ? outfit.itemIds
        .map((itemId) => wardrobeItems.find((item) => item.id === itemId))
        .filter((item) => item !== undefined)
    : [];

  const isFavorite = Boolean(outfit?.isFavorite);

  async function performDelete() {
    if (!outfit || isDeleting) return;
    setIsDeleting(true);
    try {
      await deleteOutfit(outfit.id);
      router.back();
    } catch (err) {
      setIsDeleting(false);
      Alert.alert(
        "Could not delete outfit",
        err instanceof Error ? err.message : "Please try again."
      );
    }
  }

  function confirmDelete() {
    if (!outfit || isDeleting) return;
    if (Platform.OS === "web") {
      if (window.confirm(`Delete "${outfit.name}"?`)) {
        void performDelete();
      }
      return;
    }

    Alert.alert("Delete outfit", `Delete "${outfit.name}"?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => void performDelete() },
    ]);
  }

  async function handleSave(values: OutfitFormValues) {
    if (!outfit) return;
    await updateOutfit(outfit.id, values);
    setIsEditing(false);
  }

  if (isEditing && outfit) {
    return (
      <>
        <Stack.Screen options={{ title: "Edit outfit" }} />
        <OutfitForm
          key={outfit.id}
          initialOutfit={outfit}
          submitLabel="Save changes"
          onSubmit={handleSave}
          onCancel={() => setIsEditing(false)}
        />
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: outfit?.name ?? "Outfit" }} />
      <SkeletonCrossfade
        fill
        isLoading={showLoading}
        showSkeleton={showSkeleton}
        accessibilityLabel="Loading outfit details"
        style={{ backgroundColor: colors.background }}
        skeleton={<OutfitDetailSkeleton />}
      >
        {outfit ? (
          <ScrollView
            style={{ backgroundColor: colors.background }}
            contentContainerStyle={[
              styles.content,
              { paddingBottom: Math.max(insets.bottom, 24) + 16 },
            ]}
            showsVerticalScrollIndicator={false}
          >
            {/* Hero collage */}
      <View
        style={[
          styles.hero,
          { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
        ]}
      >
        {pieces.length > 0 ? (
          <View style={styles.heroTiles}>
            {pieces.map((item) => (
              <View
                key={item.id}
                style={[
                  styles.heroTile,
                  item.imageUri
                    ? {
                        backgroundColor: ITEM_IMAGE_BG,
                        borderWidth: 1,
                        borderColor: ITEM_IMAGE_BORDER,
                      }
                    : { backgroundColor: getItemDisplayColor(item) },
                ]}
              >
                {item.imageUri ? (
                  <FadeInImage
                    uri={item.imageUri}
                    resizeMode="contain"
                    containerStyle={styles.heroTilePad}
                    fallback={
                      <View style={styles.fallbackCenter}>
                        <Ionicons
                          name={CATEGORY_ICONS[item.category]}
                          size={42}
                          color="rgba(0,0,0,0.32)"
                        />
                      </View>
                    }
                  />
                ) : (
                  <Ionicons
                    name={CATEGORY_ICONS[item.category]}
                    size={42}
                    color="rgba(0,0,0,0.32)"
                  />
                )}
              </View>
            ))}
          </View>
        ) : (
          <View style={styles.heroEmpty}>
            <Ionicons name="albums-outline" size={56} color={colors.textMuted} />
            <Text style={[styles.heroEmptyText, { color: colors.textMuted }]}>
              No pieces in this outfit
            </Text>
          </View>
        )}

        <Pressable
          onPress={() => toggleFavorite(outfit.id)}
          accessibilityRole="button"
          accessibilityLabel={isFavorite ? "Remove from favorites" : "Add to favorites"}
          accessibilityState={{ selected: isFavorite }}
          style={({ pressed }) => [
            styles.favoriteBadge,
            pressed && styles.pressed,
          ]}
        >
          <Ionicons
            name={isFavorite ? "heart" : "heart-outline"}
            size={22}
            color={isFavorite ? "#EE5D6C" : "#FFFFFF"}
          />
        </Pressable>
      </View>

      {/* Title & Occasion */}
      <View style={styles.titleBlock}>
        <Text style={[styles.name, { color: colors.text }]}>{outfit.name}</Text>
        <View style={styles.metaRow}>
          <View
            style={[
              styles.occasionPill,
              { backgroundColor: colors.glassActive, borderColor: colors.primary },
            ]}
          >
            <Text style={[styles.occasionText, { color: colors.primary }]}>
              {outfit.occasion}
            </Text>
          </View>
          <Text style={[styles.pieceCount, { color: colors.textMuted }]}>
            {pieces.length} {pieces.length === 1 ? "piece" : "pieces"}
          </Text>
        </View>
      </View>

      {/* Pieces list */}
      <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>PIECES</Text>
      {pieces.length > 0 ? (
        <View
          style={[
            styles.piecesCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          {pieces.map((item, index) => (
            <Pressable
              key={item.id}
              onPress={() =>
                router.push({
                  pathname: "/item/[id]",
                  params: { id: item.id },
                })
              }
              style={({ pressed }) => [
                styles.pieceRow,
                index < pieces.length - 1 && {
                  borderBottomWidth: 1,
                  borderBottomColor: colors.border,
                },
                pressed && styles.pressed,
              ]}
            >
              <View
                style={[
                  styles.pieceThumb,
                  item.imageUri
                    ? {
                        backgroundColor: ITEM_IMAGE_BG,
                        borderColor: ITEM_IMAGE_BORDER,
                      }
                    : {
                        backgroundColor: getItemDisplayColor(item),
                        borderColor: colors.border,
                      },
                ]}
              >
                {item.imageUri ? (
                  <FadeInImage
                    uri={item.imageUri}
                    resizeMode="contain"
                    containerStyle={styles.pieceThumbPad}
                    fallback={
                      <View style={styles.fallbackCenter}>
                        <Ionicons
                          name={CATEGORY_ICONS[item.category]}
                          size={20}
                          color="rgba(0,0,0,0.35)"
                        />
                      </View>
                    }
                  />
                ) : (
                  <Ionicons
                    name={CATEGORY_ICONS[item.category]}
                    size={20}
                    color="rgba(0,0,0,0.35)"
                  />
                )}
              </View>
              <View style={styles.pieceInfo}>
                <Text style={[styles.pieceName, { color: colors.text }]} numberOfLines={1}>
                  {item.name}
                </Text>
                <Text style={[styles.pieceMeta, { color: colors.textMuted }]} numberOfLines={1}>
                  {formatItemKindLabel(item)} · {item.colorName}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Pressable>
          ))}
        </View>
      ) : (
        <View
          style={[
            styles.noPiecesCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.noPiecesText, { color: colors.textMuted }]}>
            The items in this outfit were removed. Tap Edit outfit to pick new pieces.
          </Text>
        </View>
      )}

      {/* Actions */}
      <View style={styles.actions}>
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
            Edit outfit
          </Text>
        </Pressable>

        <Pressable
          onPress={confirmDelete}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.deleteButton,
            { backgroundColor: colors.surface, borderColor: colors.danger },
            pressed && styles.pressed,
          ]}
        >
          <Ionicons name="trash-outline" size={20} color={colors.danger} />
          <Text style={[styles.deleteButtonText, { color: colors.danger }]}>
            Delete outfit
          </Text>
        </Pressable>
      </View>
    </ScrollView>
        ) : null}
      </SkeletonCrossfade>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, gap: 16 },
  hero: {
    width: "100%",
    height: 220,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    overflow: "hidden",
  },
  heroTiles: {
    flex: 1,
    flexDirection: "row",
  },
  heroTile: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  fallbackCenter: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  heroEmpty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  heroEmptyText: {
    fontSize: 13,
  },
  favoriteBadge: {
    position: "absolute",
    top: 12,
    right: 12,
    width: 40,
    height: 40,
    borderRadius: RADIUS.pill,
    backgroundColor: "rgba(0, 0, 0, 0.45)",
    alignItems: "center",
    justifyContent: "center",
  },
  titleBlock: {
    gap: 8,
  },
  name: {
    fontSize: 26,
    fontWeight: "800",
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  occasionPill: {
    borderWidth: 1,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  occasionText: {
    fontSize: 13,
    fontWeight: "700",
  },
  pieceCount: {
    fontSize: 13,
    fontWeight: "600",
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.8,
    marginTop: 4,
  },
  piecesCard: {
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    overflow: "hidden",
  },
  pieceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
  },
  pieceThumb: {
    width: 48,
    height: 48,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  heroTilePad: {
    padding: 6,
  },
  pieceThumbPad: {
    padding: 4,
  },
  pieceInfo: {
    flex: 1,
    gap: 2,
  },
  pieceName: {
    fontSize: 15,
    fontWeight: "700",
  },
  pieceMeta: {
    fontSize: 12,
  },
  noPiecesCard: {
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    padding: 16,
  },
  noPiecesText: {
    fontSize: 13,
    lineHeight: 19,
  },
  actions: {
    gap: 12,
    marginTop: 6,
  },
  primaryButton: {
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
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  deleteButtonText: {
    fontSize: 16,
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
