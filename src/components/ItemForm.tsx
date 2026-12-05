import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import {
  ITEM_IMAGE_PICKER_OPTIONS,
  SWATCHES,
  type ColorSwatch,
} from "@/constants/itemOptions";
import { CATEGORIES, type Category, type WardrobeItem } from "@/constants/wardrobe";
import { useTheme } from "@/theme/ThemeProvider";

export type ItemFormValues = Omit<WardrobeItem, "id">;

type ItemFormProps = {
  initialItem?: WardrobeItem;
  submitLabel: string;
  onSubmit: (values: ItemFormValues) => void | Promise<void>;
  onCancel?: () => void;
};

function getInitialSwatch(initialItem?: WardrobeItem): ColorSwatch {
  if (!initialItem) return SWATCHES[0];
  return { name: initialItem.colorName, hex: initialItem.color };
}

export function ItemForm({ initialItem, submitLabel, onSubmit, onCancel }: ItemFormProps) {
  const { colors } = useTheme();

  const [imageUri, setImageUri] = useState<string | null>(initialItem?.imageUri ?? null);
  const [name, setName] = useState(initialItem?.name ?? "");
  const [category, setCategory] = useState<Category>(initialItem?.category ?? "Tops");
  const [swatch, setSwatch] = useState<ColorSwatch>(() => getInitialSwatch(initialItem));
  const [error, setError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  function applyPickerResult(result: ImagePicker.ImagePickerResult) {
    if (result.canceled || !result.assets?.[0]?.uri) return;
    setImageUri(result.assets[0].uri);
  }

  async function pickFromGallery() {
    const result = await ImagePicker.launchImageLibraryAsync(ITEM_IMAGE_PICKER_OPTIONS);
    applyPickerResult(result);
  }

  async function takePhoto() {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Camera permission needed", "Allow camera access to take a photo.");
      return;
    }
    const result = await ImagePicker.launchCameraAsync(ITEM_IMAGE_PICKER_OPTIONS);
    applyPickerResult(result);
  }

  async function handleSubmit() {
    if (isSubmitting) return;
    if (name.trim() === "") {
      setError("Give this item a name.");
      return;
    }

    setSubmitError("");
    setIsSubmitting(true);
    try {
      await onSubmit({
        name: name.trim(),
        category,
        color: swatch.hex,
        colorName: swatch.name,
        imageUri: imageUri ?? undefined,
      });
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Could not save item."
      );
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
      {/* Photo */}
      <View
        style={[
          styles.photo,
          { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
        ]}
      >
        {imageUri ? (
          <>
            <Image source={{ uri: imageUri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
            <Pressable
              onPress={() => setImageUri(null)}
              accessibilityRole="button"
              accessibilityLabel="Remove photo"
              hitSlop={8}
              style={styles.removePhoto}
            >
              <Ionicons name="close" size={18} color="#FFFFFF" />
            </Pressable>
          </>
        ) : (
          <View style={styles.photoEmpty}>
            <Ionicons name="image-outline" size={40} color={colors.textMuted} />
            <Text style={[styles.photoHint, { color: colors.textMuted }]}>
              Add a photo of your item
            </Text>
          </View>
        )}
      </View>

      <View style={styles.photoButtons}>
        <Pressable
          onPress={takePhoto}
          style={[styles.photoButton, { borderColor: colors.border, backgroundColor: colors.surface }]}
        >
          <Ionicons name="camera-outline" size={18} color={colors.text} />
          <Text style={[styles.photoButtonText, { color: colors.text }]}>Camera</Text>
        </Pressable>
        <Pressable
          onPress={pickFromGallery}
          style={[styles.photoButton, { borderColor: colors.border, backgroundColor: colors.surface }]}
        >
          <Ionicons name="images-outline" size={18} color={colors.text} />
          <Text style={[styles.photoButtonText, { color: colors.text }]}>Gallery</Text>
        </Pressable>
      </View>

      {/* Name */}
      <Text style={[styles.label, { color: colors.textMuted }]}>NAME</Text>
      <TextInput
        value={name}
        onChangeText={(text) => {
          setName(text);
          setError("");
        }}
        placeholder="e.g. Blue denim jacket"
        placeholderTextColor={colors.textMuted}
        style={[
          styles.input,
          {
            color: colors.text,
            backgroundColor: colors.surface,
            borderColor: error ? colors.danger : colors.border,
          },
        ]}
      />
      {error !== "" && <Text style={[styles.error, { color: colors.danger }]}>{error}</Text>}

      {/* Category */}
      <Text style={[styles.label, { color: colors.textMuted }]}>CATEGORY</Text>
      <View style={styles.wrap}>
        {CATEGORIES.map((c) => {
          const active = c === category;
          return (
            <Pressable
              key={c}
              onPress={() => setCategory(c)}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? colors.primary : colors.surface,
                  borderColor: active ? colors.primary : colors.border,
                },
              ]}
            >
              <Text style={[styles.chipText, { color: active ? colors.onPrimary : colors.text }]}>
                {c}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Color */}
      <Text style={[styles.label, { color: colors.textMuted }]}>
        COLOR · {swatch.name.toUpperCase()}
      </Text>
      <View style={styles.wrap}>
        {SWATCHES.map((s) => {
          const active = s.name === swatch.name;
          return (
            <Pressable
              key={s.name}
              onPress={() => setSwatch(s)}
              accessibilityLabel={s.name}
              style={[
                styles.swatch,
                {
                  backgroundColor: s.hex,
                  borderColor: active ? colors.primary : colors.border,
                  borderWidth: active ? 3 : 1,
                },
              ]}
            />
          );
        })}
      </View>

      {submitError !== "" && (
        <Text style={[styles.submitError, { color: colors.danger }]}>
          {submitError}
        </Text>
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
            <Text style={[styles.cancelText, { color: colors.text }]}>Cancel</Text>
          </Pressable>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 48 },
  photo: {
    height: 280,
    borderRadius: 20,
    borderWidth: 1,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  removePhoto: {
    position: "absolute",
    top: 12,
    right: 12,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(0, 0, 0, 0.58)",
    alignItems: "center",
    justifyContent: "center",
  },
  photoEmpty: { alignItems: "center", gap: 8 },
  photoHint: { fontSize: 13 },
  photoButtons: { flexDirection: "row", gap: 12, marginTop: 12 },
  photoButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
  },
  photoButtonText: { fontSize: 14, fontWeight: "600" },
  label: { fontSize: 12, fontWeight: "700", letterSpacing: 0.8, marginTop: 24, marginBottom: 8 },
  input: {
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 15,
  },
  error: { fontSize: 12, marginTop: 6 },
  submitError: { fontSize: 13, fontWeight: "600", marginTop: 18 },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  chip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  chipText: { fontSize: 13, fontWeight: "600" },
  swatch: { width: 40, height: 40, borderRadius: 20 },
  actions: { marginTop: 32, gap: 12 },
  save: {
    height: 52,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  saveText: { fontSize: 16, fontWeight: "700" },
  cancel: {
    height: 48,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelText: { fontSize: 15, fontWeight: "600" },
  pressed: { opacity: 0.85 },
});
