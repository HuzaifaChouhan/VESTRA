import { Ionicons } from "@expo/vector-icons";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import {
  Alert,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ItemForm, type ItemFormValues } from "@/components/ItemForm";
import { CATEGORY_ICONS } from "@/constants/itemOptions";
import { useTheme } from "@/theme/ThemeProvider";
import { useWardrobe } from "@/wardrobe/WardrobeProvider";

export default function ItemDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { items, updateItem, deleteItem } = useWardrobe();

  const [isEditing, setIsEditing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const item = items.find((entry) => entry.id === id);

  if (!item) {
    if (isDeleting) {
      return <View style={[styles.container, { backgroundColor: colors.background }]} />;
    }

    return (
      <View style={[styles.emptyContainer, { backgroundColor: colors.background }]}>
        <Stack.Screen options={{ title: "Item" }} />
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

  if (isEditing) {
    return (
      <>
        <Stack.Screen options={{ title: "Edit item" }} />
        <ItemForm
          key={item.id}
          initialItem={item}
          submitLabel="Save changes"
          onSubmit={handleSave}
          onCancel={() => setIsEditing(false)}
        />
      </>
    );
  }

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[
        styles.content,
        { paddingBottom: Math.max(insets.bottom, 24) + 16 },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <Stack.Screen options={{ title: item.name }} />

      {/* Big photo */}
      <View
        style={[
          styles.hero,
          { backgroundColor: item.color, borderColor: colors.border },
        ]}
      >
        {item.imageUri ? (
          <Image
            source={{ uri: item.imageUri }}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
          />
        ) : (
          <Ionicons
            name={CATEGORY_ICONS[item.category]}
            size={76}
            color="rgba(0,0,0,0.32)"
          />
        )}
      </View>

      {/* Item title & metadata */}
      <Text style={[styles.name, { color: colors.text }]}>{item.name}</Text>

      <View
        style={[
          styles.detailsCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={styles.detailRow}>
          <View style={styles.detailLeft}>
            <Ionicons
              name={CATEGORY_ICONS[item.category]}
              size={20}
              color={colors.textMuted}
            />
            <Text style={[styles.detailLabel, { color: colors.textMuted }]}>Category</Text>
          </View>
          <Text style={[styles.detailValue, { color: colors.text }]}>{item.category}</Text>
        </View>

        <View style={[styles.divider, { backgroundColor: colors.border }]} />

        <View style={styles.detailRow}>
          <View style={styles.detailLeft}>
            <View
              style={[
                styles.colorDot,
                { backgroundColor: item.color, borderColor: colors.border },
              ]}
            />
            <Text style={[styles.detailLabel, { color: colors.textMuted }]}>Color</Text>
          </View>
          <Text style={[styles.detailValue, { color: colors.text }]}>{item.colorName}</Text>
        </View>
      </View>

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
            Edit item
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
            Delete item
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, gap: 18 },
  hero: {
    width: "100%",
    aspectRatio: 4 / 5,
    borderRadius: 24,
    borderWidth: 1,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  name: {
    fontSize: 26,
    fontWeight: "800",
    marginTop: 2,
  },
  detailsCard: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: "hidden",
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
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
  },
  colorDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1,
  },
  divider: {
    height: 1,
  },
  actions: {
    gap: 12,
    marginTop: 6,
  },
  primaryButton: {
    height: 52,
    borderRadius: 16,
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
    borderRadius: 16,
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
    borderRadius: 14,
  },
  backButtonText: {
    fontSize: 15,
    fontWeight: "700",
  },
});
