import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";

import {
  CATEGORY_ICONS,
  ITEM_IMAGE_BG,
  ITEM_IMAGE_BORDER,
  formatItemKindLabel,
  getItemDisplayColor,
} from "@/constants/itemOptions";
import { RADIUS } from "@/constants/radius";
import {
  CATEGORIES,
  OUTFIT_OCCASIONS,
  formatCategoryLabel,
  type Category,
  type Outfit,
} from "@/constants/wardrobe";
import { useTheme } from "@/theme/ThemeProvider";
import { useWardrobe } from "@/wardrobe/WardrobeProvider";

export type OutfitFormValues = Omit<Outfit, "id">;

type OutfitFormProps = {
  initialOutfit?: Outfit;
  submitLabel: string;
  onSubmit: (values: OutfitFormValues) => void | Promise<void>;
  onCancel?: () => void;
};

const PADDING = 16;
const GAP = 10;

export function OutfitForm({
  initialOutfit,
  submitLabel,
  onSubmit,
  onCancel,
}: OutfitFormProps) {
  const { colors } = useTheme();
  const { items: wardrobeItems } = useWardrobe();
  const { width: screenWidth } = useWindowDimensions();

  const [name, setName] = useState(initialOutfit?.name ?? "");
  const [occasion, setOccasion] = useState<string>(
    initialOutfit?.occasion ?? OUTFIT_OCCASIONS[0]
  );
  const [selectedIds, setSelectedIds] = useState<string[]>(() => {
    const existingIds = initialOutfit?.itemIds ?? [];
    // Drop references to items that no longer exist in the wardrobe.
    return existingIds.filter((id) =>
      wardrobeItems.some((item) => item.id === id)
    );
  });
  const [categoryFilter, setCategoryFilter] = useState<Category | "All">("All");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const cardWidth = (screenWidth - PADDING * 2 - GAP) / 2;

  const selectedItems = useMemo(
    () =>
      selectedIds
        .map((id) => wardrobeItems.find((item) => item.id === id))
        .filter((item) => item !== undefined),
    [selectedIds, wardrobeItems]
  );

  const visibleWardrobeItems = useMemo(() => {
    if (categoryFilter === "All") return wardrobeItems;
    return wardrobeItems.filter((item) => item.category === categoryFilter);
  }, [wardrobeItems, categoryFilter]);

  function toggleItem(id: string) {
    setError("");
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((entry) => entry !== id)
        : [...current, id]
    );
  }

  async function handleSubmit() {
    if (isSubmitting) return;
    const trimmedName = name.trim();
    const trimmedOccasion = occasion.trim();

    if (!trimmedName) {
      setError("Give this outfit a name.");
      return;
    }
    if (!trimmedOccasion) {
      setError("Choose or enter an occasion.");
      return;
    }
    if (selectedIds.length === 0) {
      setError("Pick at least one piece from your wardrobe.");
      return;
    }

    setError("");
    setIsSubmitting(true);
    try {
      await onSubmit({
        name: trimmedName,
        occasion: trimmedOccasion,
        itemIds: selectedIds,
        isFavorite: initialOutfit?.isFavorite ?? false,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save outfit.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {/* Name */}
      <Text style={[styles.label, styles.firstLabel, { color: colors.textMuted }]}>
        OUTFIT NAME
      </Text>
      <TextInput
        value={name}
        onChangeText={(text) => {
          setName(text);
          setError("");
        }}
        placeholder="e.g. Weekend Coffee Run"
        placeholderTextColor={colors.textMuted}
        style={[
          styles.input,
          {
            color: colors.text,
            backgroundColor: colors.surface,
            borderColor: colors.border,
          },
        ]}
      />

      {/* Occasion */}
      <Text style={[styles.label, { color: colors.textMuted }]}>OCCASION</Text>
      <View style={styles.wrap}>
        {OUTFIT_OCCASIONS.map((option) => {
          const active = occasion.trim().toLowerCase() === option.toLowerCase();
          return (
            <Pressable
              key={option}
              onPress={() => {
                setOccasion(option);
                setError("");
              }}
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
                {option}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <TextInput
        value={occasion}
        onChangeText={(text) => {
          setOccasion(text);
          setError("");
        }}
        placeholder="Or type a custom occasion"
        placeholderTextColor={colors.textMuted}
        style={[
          styles.input,
          styles.occasionInput,
          {
            color: colors.text,
            backgroundColor: colors.surface,
            borderColor: colors.border,
          },
        ]}
      />

      {/* Selected summary */}
      <Text style={[styles.label, { color: colors.textMuted }]}>
        PIECES · {selectedItems.length} SELECTED
      </Text>
      {selectedItems.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.selectedStrip}
        >
          {selectedItems.map((item) => (
            <Pressable
              key={item.id}
              onPress={() => toggleItem(item.id)}
              accessibilityRole="button"
              accessibilityLabel={`Remove ${item.name}`}
              style={[
                styles.selectedPill,
                {
                  backgroundColor: colors.glassActive,
                  borderColor: colors.primary,
                },
              ]}
            >
              <View
                style={[
                  styles.selectedDot,
                  {
                    backgroundColor: getItemDisplayColor(item),
                    borderColor: colors.border,
                  },
                ]}
              />
              <Text
                style={[styles.selectedPillText, { color: colors.text }]}
                numberOfLines={1}
              >
                {item.name}
              </Text>
              <Ionicons name="close" size={14} color={colors.textMuted} />
            </Pressable>
          ))}
        </ScrollView>
      )}

      {/* Category filter */}
      {wardrobeItems.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {(["All", ...CATEGORIES] as (Category | "All")[]).map((cat) => {
            const active = cat === categoryFilter;
            return (
              <Pressable
                key={cat}
                onPress={() => setCategoryFilter(cat)}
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
                  {cat === "All" ? "All" : formatCategoryLabel(cat)}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      )}

      {/* Wardrobe picker grid */}
      {wardrobeItems.length === 0 ? (
        <View
          style={[
            styles.emptyWardrobe,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Ionicons name="shirt-outline" size={32} color={colors.textMuted} />
          <Text style={[styles.emptyTitle, { color: colors.text }]}>
            Your wardrobe is empty
          </Text>
          <Text style={[styles.emptyText, { color: colors.textMuted }]}>
            Add some clothing items first so you can combine them into outfits.
          </Text>
          <Pressable
            onPress={() => router.push("/add-item")}
            style={({ pressed }) => [
              styles.addItemButton,
              { backgroundColor: colors.primary },
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.addItemText, { color: colors.onPrimary }]}>
              Add item
            </Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.grid}>
          {visibleWardrobeItems.map((item) => {
            const selected = selectedIds.includes(item.id);
            return (
              <Pressable
                key={item.id}
                onPress={() => toggleItem(item.id)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: selected }}
                accessibilityLabel={`${item.name}, ${formatItemKindLabel(item)}`}
                style={({ pressed }) => [
                  styles.pieceCard,
                  {
                    width: cardWidth,
                    backgroundColor: colors.surface,
                    borderColor: selected ? colors.primary : colors.border,
                    borderWidth: selected ? 2 : 1,
                  },
                  pressed && styles.pressed,
                ]}
              >
                <View
                  style={[
                    styles.pieceTile,
                    item.imageUri
                      ? {
                          backgroundColor: ITEM_IMAGE_BG,
                          borderBottomWidth: 1,
                          borderBottomColor: ITEM_IMAGE_BORDER,
                        }
                      : { backgroundColor: getItemDisplayColor(item) },
                  ]}
                >
                  {item.imageUri ? (
                    <Image
                      source={{ uri: item.imageUri }}
                      style={styles.pieceTileImage}
                      resizeMode="contain"
                    />
                  ) : (
                    <Ionicons
                      name={CATEGORY_ICONS[item.category]}
                      size={32}
                      color="rgba(0,0,0,0.35)"
                    />
                  )}
                  <View
                    style={[
                      styles.checkBadge,
                      {
                        backgroundColor: selected
                          ? colors.primary
                          : "rgba(0,0,0,0.35)",
                        borderColor: "#FFFFFF",
                      },
                    ]}
                  >
                    {selected && (
                      <Ionicons
                        name="checkmark"
                        size={14}
                        color={colors.onPrimary}
                      />
                    )}
                  </View>
                </View>
                <View style={styles.pieceInfo}>
                  <Text
                    style={[styles.pieceName, { color: colors.text }]}
                    numberOfLines={1}
                  >
                    {item.name}
                  </Text>
                  <Text
                    style={[styles.pieceMeta, { color: colors.textMuted }]}
                    numberOfLines={1}
                  >
                    {formatItemKindLabel(item)} · {item.colorName}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      )}

      {error !== "" && (
        <Text style={[styles.error, { color: colors.danger }]}>{error}</Text>
      )}

      {/* Actions */}
      <View style={styles.actions}>
        <Pressable
          onPress={handleSubmit}
          disabled={isSubmitting}
          style={({ pressed }) => [
            styles.save,
            { backgroundColor: colors.primary },
            pressed && styles.pressed,
          ]}
        >
          {isSubmitting ? (
            <ActivityIndicator color={colors.onPrimary} />
          ) : (
            <Text style={[styles.saveText, { color: colors.onPrimary }]}>
              {submitLabel}
            </Text>
          )}
        </Pressable>

        {onCancel && (
          <Pressable
            onPress={onCancel}
            disabled={isSubmitting}
            style={({ pressed }) => [
              styles.cancel,
              { backgroundColor: colors.surface, borderColor: colors.border },
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.cancelText, { color: colors.text }]}>
              Cancel
            </Text>
          </Pressable>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: PADDING, paddingBottom: 48 },
  label: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.8,
    marginTop: 24,
    marginBottom: 8,
  },
  firstLabel: { marginTop: 4 },
  input: {
    height: 48,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 15,
  },
  occasionInput: { marginTop: 10 },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    borderWidth: 1,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  chipText: { fontSize: 13, fontWeight: "600" },
  selectedStrip: { gap: 8, paddingBottom: 10 },
  selectedPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 10,
    paddingVertical: 6,
    maxWidth: 180,
  },
  selectedDot: {
    width: 12,
    height: 12,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  selectedPillText: { fontSize: 12, fontWeight: "600", flexShrink: 1 },
  filterRow: { gap: 8, paddingBottom: 12 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: GAP },
  pieceCard: { borderRadius: RADIUS.sharp, overflow: "hidden" },
  pieceTile: {
    height: 104,
    alignItems: "center",
    justifyContent: "center",
  },
  pieceTileImage: {
    width: "86%",
    height: "86%",
  },
  checkBadge: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 24,
    height: 24,
    borderRadius: RADIUS.pill,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  pieceInfo: { padding: 10, gap: 2 },
  pieceName: { fontSize: 13, fontWeight: "700" },
  pieceMeta: { fontSize: 11 },
  emptyWardrobe: {
    borderWidth: 1,
    borderRadius: RADIUS.sharp,
    padding: 24,
    alignItems: "center",
    gap: 8,
  },
  emptyTitle: { fontSize: 16, fontWeight: "700" },
  emptyText: { fontSize: 13, textAlign: "center" },
  addItemButton: {
    marginTop: 6,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: RADIUS.pill,
  },
  addItemText: { fontSize: 14, fontWeight: "700" },
  error: { fontSize: 13, fontWeight: "600", marginTop: 14 },
  actions: { marginTop: 28, gap: 12 },
  save: {
    height: 52,
    borderRadius: RADIUS.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  saveText: { fontSize: 16, fontWeight: "700" },
  cancel: {
    height: 48,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelText: { fontSize: 15, fontWeight: "600" },
  pressed: { opacity: 0.85 },
});
