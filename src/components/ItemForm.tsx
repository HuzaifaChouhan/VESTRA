import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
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
import { DailyLimitReachedError, removeBackground } from "@/lib/aiService";
import { useTheme } from "@/theme/ThemeProvider";

export type ItemFormValues = Omit<WardrobeItem, "id">;

type ItemFormProps = {
  initialItem?: WardrobeItem;
  submitLabel: string;
  onSubmit: (values: ItemFormValues) => void | Promise<void>;
  onCancel?: () => void;
  enableBackgroundRemoval?: boolean;
};

function getInitialSwatch(initialItem?: WardrobeItem): ColorSwatch {
  if (!initialItem) return SWATCHES[0];
  return { name: initialItem.colorName, hex: initialItem.color };
}

export function ItemForm({
  initialItem,
  submitLabel,
  onSubmit,
  onCancel,
  enableBackgroundRemoval = false,
}: ItemFormProps) {
  const { colors } = useTheme();

  const [imageUri, setImageUri] = useState<string | null>(initialItem?.imageUri ?? null);
  const [cutoutImageUri, setCutoutImageUri] = useState<string | null>(null);
  const [useOriginalPhoto, setUseOriginalPhoto] = useState(false);
  const [isRemovingBg, setIsRemovingBg] = useState(false);
  const [bgStatusMessage, setBgStatusMessage] = useState("");
  const [bgDebugReason, setBgDebugReason] = useState("");
  const [name, setName] = useState(initialItem?.name ?? "");
  const [category, setCategory] = useState<Category>(initialItem?.category ?? "Tops");
  const [swatch, setSwatch] = useState<ColorSwatch>(() => getInitialSwatch(initialItem));
  const [error, setError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isMountedRef = useRef(true);
  const removalSeqRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const latestCategoryRef = useRef(category);
  latestCategoryRef.current = category;

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      abortControllerRef.current?.abort();
    };
  }, []);

  const showingCutout = Boolean(cutoutImageUri && !useOriginalPhoto);
  const activeImageUri = showingCutout ? cutoutImageUri : imageUri;

  function cancelPendingBackgroundRemoval() {
    removalSeqRef.current += 1;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
  }

  async function processPhotoBackground(pickedUri: string) {
    cancelPendingBackgroundRemoval();
    const requestId = removalSeqRef.current;
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsRemovingBg(true);
    setBgStatusMessage("");
    setBgDebugReason("");

    try {
      const resultUri = await removeBackground(
        pickedUri,
        latestCategoryRef.current,
        controller.signal
      );
      if (!isMountedRef.current || requestId !== removalSeqRef.current) return;
      setCutoutImageUri(resultUri);
    } catch (err) {
      if (
        !isMountedRef.current ||
        requestId !== removalSeqRef.current ||
        controller.signal.aborted
      ) {
        return;
      }
      setCutoutImageUri(null);
      if (err instanceof DailyLimitReachedError) {
        setBgStatusMessage(
          "You've used all your cutouts for today. Using your original photo."
        );
        setBgDebugReason("");
      } else {
        setBgStatusMessage("Couldn't remove the background, using your original photo");
        setBgDebugReason(err instanceof Error ? err.message : String(err));
      }
    } finally {
      if (isMountedRef.current && requestId === removalSeqRef.current) {
        setIsRemovingBg(false);
      }
    }
  }

  function applyPickerResult(result: ImagePicker.ImagePickerResult) {
    if (result.canceled || !result.assets?.[0]?.uri) return;
    const pickedUri = result.assets[0].uri;
    setImageUri(pickedUri);
    setCutoutImageUri(null);
    setUseOriginalPhoto(false);
    setBgStatusMessage("");
    setBgDebugReason("");

    if (enableBackgroundRemoval) {
      void processPhotoBackground(pickedUri);
    }
  }

  function handleClearPhoto() {
    cancelPendingBackgroundRemoval();
    setImageUri(null);
    setCutoutImageUri(null);
    setUseOriginalPhoto(false);
    setIsRemovingBg(false);
    setBgStatusMessage("");
    setBgDebugReason("");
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
        imageUri: activeImageUri ?? undefined,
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
          {
            backgroundColor: showingCutout ? colors.surface : colors.surfaceAlt,
            borderColor: colors.border,
          },
        ]}
      >
        {activeImageUri ? (
          <>
            <Image
              source={{ uri: activeImageUri }}
              style={showingCutout ? styles.cutoutImage : StyleSheet.absoluteFill}
              resizeMode={showingCutout ? "contain" : "cover"}
            />
            {isRemovingBg && (
              <View style={[StyleSheet.absoluteFill, styles.removingOverlay]}>
                <View
                  style={[
                    styles.removingPill,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <ActivityIndicator size="small" color={colors.primary} />
                  <Text style={[styles.removingText, { color: colors.text }]}>
                    Removing background...
                  </Text>
                </View>
              </View>
            )}
            <Pressable
              onPress={handleClearPhoto}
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

      {cutoutImageUri && !isRemovingBg && (
        <View
          style={[
            styles.toggleRow,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.toggleLabel, { color: colors.text }]}>
            Use original photo
          </Text>
          <Switch
            value={useOriginalPhoto}
            onValueChange={setUseOriginalPhoto}
            trackColor={{ false: colors.border, true: colors.primary }}
            thumbColor={colors.surface}
          />
        </View>
      )}

      {bgStatusMessage !== "" && !isRemovingBg && (
        <View
          style={[
            styles.bgStatusRow,
            { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
          ]}
        >
          <Ionicons name="information-circle-outline" size={16} color={colors.textMuted} />
          <View style={styles.bgStatusTextWrap}>
            <Text style={[styles.bgStatusText, { color: colors.textMuted }]}>
              {bgStatusMessage}
            </Text>
            {__DEV__ && bgDebugReason !== "" && (
              <Text style={[styles.bgDebugText, { color: colors.textMuted }]}>
                {bgDebugReason}
              </Text>
            )}
          </View>
        </View>
      )}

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
  cutoutImage: { width: "88%", height: "88%" },
  removingOverlay: {
    backgroundColor: "rgba(0, 0, 0, 0.32)",
    alignItems: "center",
    justifyContent: "center",
  },
  removingPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
  },
  removingText: { fontSize: 13, fontWeight: "600" },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 14,
    borderWidth: 1,
  },
  toggleLabel: { fontSize: 13, fontWeight: "600" },
  bgStatusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  bgStatusTextWrap: { flex: 1, gap: 2 },
  bgStatusText: { fontSize: 12, lineHeight: 16 },
  bgDebugText: { fontSize: 11, lineHeight: 14, opacity: 0.85 },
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
