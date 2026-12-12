import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  BackHandler,
  Easing,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import ColorPicker, {
  BrightnessSlider,
  Panel3,
  Preview,
} from "reanimated-color-picker";

import {
  ITEM_IMAGE_BG,
  ITEM_IMAGE_BORDER,
  ITEM_IMAGE_PICKER_OPTIONS,
  ITEM_SEASONS,
  ITEM_STYLES,
  ITEM_TYPES_BY_CATEGORY,
  SWATCHES,
  findNearestColorSwatch,
  formatOptionLabel,
  normalizeHexColor,
  normalizeOptionArray,
  normalizeSeasonArray,
  resolveSwatch,
  type ColorSwatch,
} from "@/constants/itemOptions";
import {
  CATEGORIES,
  formatCategoryLabel,
  normalizeCategory,
  type Category,
  type WardrobeItem,
} from "@/constants/wardrobe";
import {
  DailyLimitReachedError,
  analyzeItem,
  checkPhotoQuality,
  removeBackground,
  type CutOffSide,
  type PhotoQualityIssue,
} from "@/lib/aiService";
import { RADIUS } from "@/constants/radius";
import { useTheme } from "@/theme/ThemeProvider";

export type ItemFormValues = Omit<WardrobeItem, "id">;

type ItemFormProps = {
  initialItem?: WardrobeItem;
  submitLabel: string;
  onSubmit: (values: ItemFormValues) => void | Promise<void>;
  onCancel?: () => void;
  enableBackgroundRemoval?: boolean;
};

const OVERLAY_FADE_MS = 250;
const SKIP_REVEAL_DELAY_MS = 20_000;
const ALL_SEASON_KEY = "all-season";
const INDIVIDUAL_SEASONS = ITEM_SEASONS.filter(
  (option) => option !== ALL_SEASON_KEY
);

function getInitialSeasons(rawSeason: unknown): string[] {
  const normalized = normalizeSeasonArray(rawSeason);
  if (
    normalized.includes(ALL_SEASON_KEY) ||
    INDIVIDUAL_SEASONS.every((s) => normalized.includes(s))
  ) {
    return [ALL_SEASON_KEY];
  }
  return normalized;
}

function getInitialSwatch(initialItem?: WardrobeItem): ColorSwatch {
  if (!initialItem) return SWATCHES[0];
  return (
    resolveSwatch(initialItem.colorName) ?? {
      name: initialItem.colorName,
      hex: initialItem.color,
    }
  );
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
  const [isCheckingPhoto, setIsCheckingPhoto] = useState(false);
  const [photoWarning, setPhotoWarning] = useState<
    | {
        kind: "quality";
        uri: string;
        issues: PhotoQualityIssue[];
      }
    | {
        kind: "cutoff";
        sides: CutOffSide[];
      }
    | null
  >(null);
  const [overlayVisible, setOverlayVisible] = useState(false);
  const [showSkipButton, setShowSkipButton] = useState(false);
  const [bgStatusMessage, setBgStatusMessage] = useState("");
  const [bgDebugReason, setBgDebugReason] = useState("");

  const [name, setName] = useState(initialItem?.name ?? "");
  const [category, setCategory] = useState<Category | null>(() =>
    initialItem ? normalizeCategory(initialItem.category) : null
  );
  const [type, setType] = useState<string | null>(
    () => initialItem?.type?.trim() || null
  );
  const [swatch, setSwatch] = useState<ColorSwatch>(() =>
    getInitialSwatch(initialItem)
  );
  const [colorHex, setColorHex] = useState<string | null>(
    () => normalizeHexColor(initialItem?.colorHex) ?? null
  );
  const [customPickerOpen, setCustomPickerOpen] = useState(false);
  const [customDraftHex, setCustomDraftHex] = useState<string>(
    () =>
      normalizeHexColor(initialItem?.colorHex) ??
      getInitialSwatch(initialItem).hex
  );
  const [style, setStyle] = useState<string[]>(() =>
    normalizeOptionArray(initialItem?.style)
  );
  const [season, setSeason] = useState<string[]>(() =>
    getInitialSeasons(initialItem?.season)
  );
  const [moreOpen, setMoreOpen] = useState(false);
  const [brand, setBrand] = useState(initialItem?.brand ?? "");
  const [size, setSize] = useState(initialItem?.size ?? "");
  const [notes, setNotes] = useState(initialItem?.notes ?? "");

  const [error, setError] = useState("");
  const [categoryError, setCategoryError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isMountedRef = useRef(true);
  const removalSeqRef = useRef(0);
  const analysisSeqRef = useRef(0);
  const checkSeqRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const analysisAbortRef = useRef<AbortController | null>(null);
  const checkAbortRef = useRef<AbortController | null>(null);
  const lastPhotoSourceRef = useRef<"camera" | "gallery">("gallery");
  const hasUserPickedColorRef = useRef(false);

  const overlayVisibleRef = useRef(overlayVisible);
  overlayVisibleRef.current = overlayVisible;
  const overlayOpacity = useRef(new Animated.Value(0)).current;
  const hangerSwing = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      abortControllerRef.current?.abort();
      analysisAbortRef.current?.abort();
      checkAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (isRemovingBg) {
      setOverlayVisible(true);
      setShowSkipButton(false);
      overlayOpacity.stopAnimation();
      Animated.timing(overlayOpacity, {
        toValue: 1,
        duration: OVERLAY_FADE_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();

      const skipTimer = setTimeout(() => {
        if (isMountedRef.current) {
          setShowSkipButton(true);
        }
      }, SKIP_REVEAL_DELAY_MS);

      return () => {
        clearTimeout(skipTimer);
      };
    }

    if (overlayVisibleRef.current) {
      setShowSkipButton(false);
      overlayOpacity.stopAnimation();
      Animated.timing(overlayOpacity, {
        toValue: 0,
        duration: OVERLAY_FADE_MS,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished && isMountedRef.current) {
          setOverlayVisible(false);
        }
      });
    }
  }, [isRemovingBg, overlayOpacity]);

  useEffect(() => {
    if (!overlayVisible) return;
    hangerSwing.setValue(-1);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(hangerSwing, {
          toValue: 1,
          duration: 850,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(hangerSwing, {
          toValue: -1,
          duration: 850,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => {
      loop.stop();
    };
  }, [overlayVisible, hangerSwing]);

  useEffect(() => {
    if (!overlayVisible) return;
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => true
    );
    return () => subscription.remove();
  }, [overlayVisible]);

  const showingCutout = Boolean(cutoutImageUri && !useOriginalPhoto);
  const activeImageUri = showingCutout ? cutoutImageUri : imageUri;
  const availableTypes = category ? ITEM_TYPES_BY_CATEGORY[category] : [];
  const hasMoreDetails = Boolean(brand.trim() || size.trim() || notes.trim());

  const hangerRotate = hangerSwing.interpolate({
    inputRange: [-1, 1],
    outputRange: ["-7deg", "7deg"],
  });

  function cancelPendingBackgroundRemoval() {
    removalSeqRef.current += 1;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
  }

  function cancelPendingPhotoCheck() {
    checkSeqRef.current += 1;
    checkAbortRef.current?.abort();
    checkAbortRef.current = null;
  }

  function cancelPendingColorAnalysis() {
    analysisSeqRef.current += 1;
    analysisAbortRef.current?.abort();
    analysisAbortRef.current = null;
  }

  async function analyzeAndApplyColors(targetUri: string) {
    if (hasUserPickedColorRef.current) return;
    cancelPendingColorAnalysis();
    const requestId = analysisSeqRef.current;
    const controller = new AbortController();
    analysisAbortRef.current = controller;

    const detected = await analyzeItem(targetUri, controller.signal);
    if (
      !detected ||
      !isMountedRef.current ||
      requestId !== analysisSeqRef.current ||
      controller.signal.aborted ||
      hasUserPickedColorRef.current
    ) {
      return;
    }

    const detectedHex = normalizeHexColor(detected.colorHex);
    const detectedSwatch =
      resolveSwatch(detected.color) ??
      (detectedHex ? findNearestColorSwatch(detectedHex) : undefined);
    if (detectedSwatch) {
      setSwatch(detectedSwatch);
    }
    setColorHex(detectedHex);
  }

  function handleSkipBackgroundRemoval() {
    cancelPendingBackgroundRemoval();
    setCutoutImageUri(null);
    setUseOriginalPhoto(false);
    setIsRemovingBg(false);
    setBgStatusMessage("Background removal skipped, using your original photo");
    setBgDebugReason("");
    if (imageUri) {
      void analyzeAndApplyColors(imageUri);
    }
  }

  async function processPhotoBackground(pickedUri: string) {
    cancelPendingBackgroundRemoval();
    cancelPendingColorAnalysis();
    const requestId = removalSeqRef.current;
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsRemovingBg(true);
    setBgStatusMessage("");
    setBgDebugReason("");

    let imageForColorAnalysis = pickedUri;
    try {
      const cutout = await removeBackground(pickedUri, controller.signal);
      if (!isMountedRef.current || requestId !== removalSeqRef.current) return;
      setCutoutImageUri(cutout.uri);
      setUseOriginalPhoto(false);
      imageForColorAnalysis = cutout.uri;
      if (cutout.cutOff) {
        setPhotoWarning({ kind: "cutoff", sides: cutout.cutOffSides });
      }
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
        if (!controller.signal.aborted) {
          void analyzeAndApplyColors(imageForColorAnalysis);
        }
      }
    }
  }

  async function checkAndProcessPhoto(pickedUri: string) {
    cancelPendingPhotoCheck();
    const checkId = checkSeqRef.current;
    const controller = new AbortController();
    checkAbortRef.current = controller;

    setIsCheckingPhoto(true);
    let checkResult = null;
    try {
      checkResult = await checkPhotoQuality(pickedUri, controller.signal);
    } finally {
      if (isMountedRef.current && checkId === checkSeqRef.current) {
        setIsCheckingPhoto(false);
      }
    }

    if (
      !isMountedRef.current ||
      checkId !== checkSeqRef.current ||
      controller.signal.aborted
    ) {
      return;
    }

    if (checkResult && !checkResult.ok && checkResult.issues.length > 0) {
      setPhotoWarning({
        kind: "quality",
        uri: pickedUri,
        issues: checkResult.issues,
      });
      return;
    }

    void processPhotoBackground(pickedUri);
  }

  function handleRetakeWarningPhoto() {
    setPhotoWarning(null);
    if (lastPhotoSourceRef.current === "camera") {
      void takePhoto();
    } else {
      void pickFromGallery();
    }
  }

  function handleContinueFromWarning() {
    const pending = photoWarning;
    setPhotoWarning(null);
    if (pending?.kind === "quality") {
      void processPhotoBackground(pending.uri);
    }
  }

  function applyPickerResult(result: ImagePicker.ImagePickerResult) {
    if (result.canceled || !result.assets?.[0]?.uri) return;
    const pickedUri = result.assets[0].uri;
    cancelPendingPhotoCheck();
    cancelPendingBackgroundRemoval();
    cancelPendingColorAnalysis();
    setPhotoWarning(null);
    setIsCheckingPhoto(false);
    setImageUri(pickedUri);
    setCutoutImageUri(null);
    setUseOriginalPhoto(false);
    setIsRemovingBg(false);
    setBgStatusMessage("");
    setBgDebugReason("");

    if (enableBackgroundRemoval) {
      void checkAndProcessPhoto(pickedUri);
    } else {
      void analyzeAndApplyColors(pickedUri);
    }
  }

  function handleClearPhoto() {
    cancelPendingPhotoCheck();
    cancelPendingBackgroundRemoval();
    cancelPendingColorAnalysis();
    setPhotoWarning(null);
    setIsCheckingPhoto(false);
    setImageUri(null);
    setCutoutImageUri(null);
    setUseOriginalPhoto(false);
    setIsRemovingBg(false);
    setBgStatusMessage("");
    setBgDebugReason("");
  }

  function handleSelectPrimarySwatch(nextSwatch: ColorSwatch) {
    hasUserPickedColorRef.current = true;
    setSwatch(nextSwatch);
    setColorHex(null);
  }

  function handleOpenCustomPicker() {
    setCustomDraftHex(colorHex ?? swatch.hex);
    setCustomPickerOpen(true);
  }

  function handleApplyCustomColor() {
    const normalized = normalizeHexColor(customDraftHex) ?? swatch.hex;
    const nearest = findNearestColorSwatch(normalized);
    hasUserPickedColorRef.current = true;
    setSwatch(nearest);
    setColorHex(normalized);
    setCustomPickerOpen(false);
  }

  function handleSelectCategory(nextCategory: Category) {
    setCategory(nextCategory);
    setCategoryError("");
    if (type && !ITEM_TYPES_BY_CATEGORY[nextCategory].includes(type)) {
      setType(null);
    }
  }

  function handleSelectType(option: string) {
    setType((current) => (current === option ? null : option));
  }

  function handleToggleSeason(option: string) {
    setSeason((current) => {
      if (option === ALL_SEASON_KEY) {
        return current.includes(ALL_SEASON_KEY) ? [] : [ALL_SEASON_KEY];
      }
      if (current.includes(ALL_SEASON_KEY)) {
        return [option];
      }
      const next = current.includes(option)
        ? current.filter((entry) => entry !== option)
        : [...current, option];
      if (INDIVIDUAL_SEASONS.every((s) => next.includes(s))) {
        return [ALL_SEASON_KEY];
      }
      return next;
    });
  }

  async function pickFromGallery() {
    lastPhotoSourceRef.current = "gallery";
    const result = await ImagePicker.launchImageLibraryAsync(ITEM_IMAGE_PICKER_OPTIONS);
    applyPickerResult(result);
  }

  async function takePhoto() {
    lastPhotoSourceRef.current = "camera";
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Camera permission needed", "Allow camera access to take a photo.");
      return;
    }
    const result = await ImagePicker.launchCameraAsync(ITEM_IMAGE_PICKER_OPTIONS);
    applyPickerResult(result);
  }

  async function handleSubmit() {
    if (isSubmitting || isRemovingBg || isCheckingPhoto) return;
    let hasValidationError = false;
    if (name.trim() === "") {
      setError("Give this item a name.");
      hasValidationError = true;
    }
    if (!category) {
      setCategoryError("Pick a category for this item.");
      hasValidationError = true;
    }
    if (hasValidationError || !category) return;

    setSubmitError("");
    setIsSubmitting(true);
    try {
      await onSubmit({
        name: name.trim(),
        category,
        type,
        color: swatch.hex,
        colorName: swatch.name,
        colorHex,
        style,
        season,
        brand: brand.trim() || null,
        size: size.trim() || null,
        notes: notes.trim() || null,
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
    <>
      <ScrollView
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        scrollEnabled={!overlayVisible}
      >
        {/* Photo */}
        <View
          style={[
            styles.photo,
            activeImageUri
              ? {
                  backgroundColor: ITEM_IMAGE_BG,
                  borderColor: ITEM_IMAGE_BORDER,
                }
              : {
                  backgroundColor: colors.surfaceAlt,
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

        {isCheckingPhoto && !isRemovingBg && (
          <View
            style={[
              styles.bgStatusRow,
              { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
            ]}
          >
            <ActivityIndicator size="small" color={colors.primary} />
            <View style={styles.bgStatusTextWrap}>
              <Text style={[styles.bgStatusText, { color: colors.textMuted }]}>
                Checking photo...
              </Text>
            </View>
          </View>
        )}

        {bgStatusMessage !== "" && !isRemovingBg && !isCheckingPhoto && (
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
                onPress={() => handleSelectCategory(c)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? colors.primary : colors.surface,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text style={[styles.chipText, { color: active ? colors.onPrimary : colors.text }]}>
                  {formatCategoryLabel(c)}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {categoryError !== "" && (
          <Text style={[styles.error, { color: colors.danger }]}>{categoryError}</Text>
        )}

        {/* Type */}
        {category ? (
          <>
            <Text style={[styles.label, { color: colors.textMuted }]}>
              TYPE{type ? ` · ${formatOptionLabel(type).toUpperCase()}` : ""}
            </Text>
            <View style={styles.wrap}>
              {availableTypes.map((option) => {
                const active = option === type;
                return (
                  <Pressable
                    key={option}
                    onPress={() => handleSelectType(option)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? colors.primary : colors.surface,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text style={[styles.chipText, { color: active ? colors.onPrimary : colors.text }]}>
                      {formatOptionLabel(option)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </>
        ) : null}

        {/* Color */}
        <Text style={[styles.label, { color: colors.textMuted }]}>
          COLOR · {swatch.name.toUpperCase()}
          {colorHex ? ` (${colorHex})` : ""}
        </Text>
        <View style={styles.wrap}>
          {SWATCHES.map((s) => {
            const active = !colorHex && s.name === swatch.name;
            return (
              <Pressable
                key={s.name}
                onPress={() => handleSelectPrimarySwatch(s)}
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

          <Pressable
            onPress={handleOpenCustomPicker}
            accessibilityRole="button"
            accessibilityLabel="Pick custom color"
            style={[
              styles.customColorChip,
              {
                backgroundColor: colorHex ? colors.glassActive : colors.surface,
                borderColor: colorHex ? colors.primary : colors.border,
                borderWidth: colorHex ? 2 : 1,
              },
            ]}
          >
            {colorHex ? (
              <View
                style={[
                  styles.customColorDot,
                  { backgroundColor: colorHex, borderColor: colors.border },
                ]}
              />
            ) : (
              <Ionicons
                name="color-palette-outline"
                size={16}
                color={colors.text}
              />
            )}
            <Text style={[styles.chipText, { color: colors.text }]}>Custom</Text>
          </Pressable>
        </View>

        {/* Style */}
        <Text style={[styles.label, { color: colors.textMuted }]}>STYLE</Text>
        <View style={styles.wrap}>
          {ITEM_STYLES.map((option) => {
            const active = style.includes(option);
            return (
              <Pressable
                key={option}
                onPress={() =>
                  setStyle((current) =>
                    current.includes(option)
                      ? current.filter((entry) => entry !== option)
                      : [...current, option]
                  )
                }
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? colors.primary : colors.surface,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text style={[styles.chipText, { color: active ? colors.onPrimary : colors.text }]}>
                  {formatOptionLabel(option)}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Season */}
        <Text style={[styles.label, { color: colors.textMuted }]}>SEASON</Text>
        <View style={styles.wrap}>
          {ITEM_SEASONS.map((option) => {
            const active = season.includes(option);
            return (
              <Pressable
                key={option}
                onPress={() => handleToggleSeason(option)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? colors.primary : colors.surface,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text style={[styles.chipText, { color: active ? colors.onPrimary : colors.text }]}>
                  {formatOptionLabel(option)}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* More details (collapsed by default) */}
        <Pressable
          onPress={() => setMoreOpen((prev) => !prev)}
          accessibilityRole="button"
          accessibilityState={{ expanded: moreOpen }}
          style={[
            styles.moreHeader,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.moreHeaderLeft}>
            <Text style={[styles.moreHeaderText, { color: colors.text }]}>
              More details
            </Text>
            {hasMoreDetails && !moreOpen && (
              <View style={[styles.moreDot, { backgroundColor: colors.accent }]} />
            )}
          </View>
          <Ionicons
            name={moreOpen ? "chevron-up" : "chevron-down"}
            size={18}
            color={colors.textMuted}
          />
        </Pressable>

        {moreOpen && (
          <View
            style={[
              styles.moreBody,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.subLabel, { color: colors.textMuted }]}>BRAND</Text>
            <TextInput
              value={brand}
              onChangeText={setBrand}
              placeholder="e.g. Zara, Levi's"
              placeholderTextColor={colors.textMuted}
              style={[
                styles.subInput,
                {
                  color: colors.text,
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                },
              ]}
            />

            <Text style={[styles.subLabel, { color: colors.textMuted }]}>SIZE</Text>
            <TextInput
              value={size}
              onChangeText={setSize}
              placeholder="e.g. M, 32, UK 8"
              placeholderTextColor={colors.textMuted}
              style={[
                styles.subInput,
                {
                  color: colors.text,
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                },
              ]}
            />

            <Text style={[styles.subLabel, { color: colors.textMuted }]}>NOTES</Text>
            <TextInput
              value={notes}
              onChangeText={setNotes}
              placeholder="Fit, fabric, or care notes"
              placeholderTextColor={colors.textMuted}
              multiline
              textAlignVertical="top"
              style={[
                styles.notesInput,
                {
                  color: colors.text,
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                },
              ]}
            />
          </View>
        )}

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

      {/* Full-screen background removal modal overlay (covers header & blocks touches/back) */}
      <Modal
        transparent
        visible={overlayVisible}
        statusBarTranslucent
        animationType="none"
        onRequestClose={() => {
          // Block Android hardware back button while background removal runs.
        }}
      >
        <Animated.View
          style={[styles.fullScreenBackdrop, { opacity: overlayOpacity }]}
        >
          <View
            style={[
              styles.overlayCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View
              style={[
                styles.overlayIconBadge,
                { backgroundColor: colors.glassActive },
              ]}
            >
              <Animated.View
                style={{
                  transform: [{ rotate: hangerRotate }],
                }}
              >
                <MaterialCommunityIcons
                  name="hanger"
                  size={34}
                  color={colors.primary}
                />
              </Animated.View>
            </View>

            <Text style={[styles.overlayTitle, { color: colors.text }]}>
              Removing background...
            </Text>
            <Text style={[styles.overlaySubtitle, { color: colors.textMuted }]}>
              This takes a few seconds
            </Text>

            {showSkipButton && (
              <Pressable
                onPress={handleSkipBackgroundRemoval}
                accessibilityRole="button"
                accessibilityLabel="Skip background removal"
                style={({ pressed }) => [
                  styles.skipButton,
                  {
                    backgroundColor: colors.surfaceAlt,
                    borderColor: colors.border,
                  },
                  pressed && styles.pressed,
                ]}
              >
                <Text style={[styles.skipButtonText, { color: colors.text }]}>
                  Skip
                </Text>
              </Pressable>
            )}
          </View>
        </Animated.View>
      </Modal>

      {/* Custom color wheel picker modal */}
      <Modal
        transparent
        visible={customPickerOpen}
        animationType="fade"
        onRequestClose={() => setCustomPickerOpen(false)}
      >
        <GestureHandlerRootView style={styles.pickerModalRoot}>
          <View style={styles.pickerBackdrop}>
            <View
              style={[
                styles.pickerCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={styles.pickerHeader}>
                <Text style={[styles.pickerTitle, { color: colors.text }]}>
                  Custom color
                </Text>
                <Text style={[styles.pickerNearest, { color: colors.textMuted }]}>
                  Nearest: {findNearestColorSwatch(customDraftHex).name}
                </Text>
              </View>

              <ColorPicker
                value={customDraftHex}
                onCompleteJS={({ hex }) => {
                  const normalized = normalizeHexColor(hex);
                  if (normalized) {
                    setCustomDraftHex(normalized);
                  }
                }}
                style={styles.colorPicker}
              >
                <Preview
                  hideInitialColor
                  style={[styles.pickerPreview, { borderColor: colors.border }]}
                />
                <Panel3
                  centerChannel="saturation"
                  style={styles.colorWheel}
                />
                <BrightnessSlider style={styles.brightnessSlider} />
              </ColorPicker>

              <View style={styles.pickerActions}>
                <Pressable
                  onPress={() => setCustomPickerOpen(false)}
                  style={({ pressed }) => [
                    styles.pickerActionBtn,
                    {
                      backgroundColor: colors.surfaceAlt,
                      borderColor: colors.border,
                    },
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={[styles.pickerCancelText, { color: colors.text }]}>
                    Cancel
                  </Text>
                </Pressable>
                <Pressable
                  onPress={handleApplyCustomColor}
                  style={({ pressed }) => [
                    styles.pickerActionBtn,
                    {
                      backgroundColor: colors.primary,
                      borderColor: colors.primary,
                    },
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={[styles.pickerApplyText, { color: colors.onPrimary }]}>
                    Use color
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        </GestureHandlerRootView>
      </Modal>

      {/* Photo quality & cut-off warning dialog */}
      <Modal
        transparent
        visible={Boolean(photoWarning) && !overlayVisible}
        animationType="fade"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={handleContinueFromWarning}
      >
        <View style={styles.pickerBackdrop}>
          <View
            style={[
              styles.pickerCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.pickerTitle, { color: colors.text }]}>
              {photoWarning?.kind === "cutoff"
                ? "Part of the item may be cut off"
                : "This photo may not work well"}
            </Text>

            <View style={styles.warningMessages}>
              {photoWarning?.kind === "cutoff" ? (
                <Text style={[styles.warningLine, { color: colors.textMuted }]}>
                  Try a photo where the whole item is inside the frame, with some space around it.
                </Text>
              ) : (
                <>
                  {photoWarning?.issues.includes("dark") && (
                    <Text style={[styles.warningLine, { color: colors.textMuted }]}>
                      It looks too dark. Try brighter, even light.
                    </Text>
                  )}
                  {photoWarning?.issues.includes("blurry") && (
                    <Text style={[styles.warningLine, { color: colors.textMuted }]}>
                      It looks blurry. Hold the phone steady and tap to focus.
                    </Text>
                  )}
                </>
              )}
            </View>

            <View style={styles.pickerActions}>
              <Pressable
                onPress={handleRetakeWarningPhoto}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.pickerActionBtn,
                  {
                    backgroundColor: colors.surfaceAlt,
                    borderColor: colors.border,
                  },
                  pressed && styles.pressed,
                ]}
              >
                <Text style={[styles.pickerCancelText, { color: colors.text }]}>
                  Retake
                </Text>
              </Pressable>
              <Pressable
                onPress={handleContinueFromWarning}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.pickerActionBtn,
                  {
                    backgroundColor: colors.primary,
                    borderColor: colors.primary,
                  },
                  pressed && styles.pressed,
                ]}
              >
                <Text style={[styles.pickerApplyText, { color: colors.onPrimary }]}>
                  {photoWarning?.kind === "cutoff" ? "Keep it" : "Use anyway"}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 48 },
  photo: {
    height: 280,
    borderRadius: RADIUS.sharp,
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
    borderRadius: RADIUS.pill,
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
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  photoButtonText: { fontSize: 14, fontWeight: "600" },
  cutoutImage: { width: "88%", height: "88%" },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.sharp,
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
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
  },
  bgStatusTextWrap: { flex: 1, gap: 2 },
  bgStatusText: { fontSize: 12, lineHeight: 16 },
  bgDebugText: { fontSize: 11, lineHeight: 14, opacity: 0.85 },
  label: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.8,
    marginTop: 24,
    marginBottom: 8,
  },
  input: {
    height: 48,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 15,
  },
  error: { fontSize: 12, marginTop: 6 },
  submitError: { fontSize: 13, fontWeight: "600", marginTop: 18 },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  chip: {
    borderWidth: 1,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  chipText: { fontSize: 13, fontWeight: "600" },
  swatch: { width: 40, height: 40, borderRadius: RADIUS.pill },
  customColorChip: {
    height: 40,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  customColorDot: {
    width: 16,
    height: 16,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  moreHeader: {
    marginTop: 24,
    height: 48,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  moreHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  moreHeaderText: {
    fontSize: 14,
    fontWeight: "600",
  },
  moreDot: {
    width: 7,
    height: 7,
    borderRadius: RADIUS.pill,
  },
  moreBody: {
    marginTop: 10,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  subLabel: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.8,
    marginTop: 6,
  },
  subInput: {
    height: 44,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  notesInput: {
    minHeight: 84,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  actions: { marginTop: 32, gap: 12 },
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
  fullScreenBackdrop: {
    flex: 1,
    backgroundColor: "rgba(14, 11, 18, 0.56)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  overlayCard: {
    width: "100%",
    maxWidth: 300,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    paddingVertical: 28,
    paddingHorizontal: 24,
    alignItems: "center",
    gap: 8,
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  overlayIconBadge: {
    width: 68,
    height: 68,
    borderRadius: RADIUS.pill,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  overlayTitle: {
    fontSize: 17,
    fontWeight: "700",
    textAlign: "center",
  },
  overlaySubtitle: {
    fontSize: 13,
    textAlign: "center",
  },
  skipButton: {
    marginTop: 12,
    paddingHorizontal: 22,
    paddingVertical: 9,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  skipButtonText: {
    fontSize: 14,
    fontWeight: "600",
  },
  pickerModalRoot: {
    flex: 1,
  },
  pickerBackdrop: {
    flex: 1,
    backgroundColor: "rgba(14, 11, 18, 0.56)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  pickerCard: {
    width: "100%",
    maxWidth: 340,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    padding: 20,
    gap: 16,
  },
  pickerHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  pickerTitle: {
    fontSize: 17,
    fontWeight: "700",
  },
  pickerNearest: {
    fontSize: 13,
    fontWeight: "600",
  },
  colorPicker: {
    gap: 14,
  },
  pickerPreview: {
    height: 36,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
  },
  colorWheel: {
    width: 220,
    height: 220,
    alignSelf: "center",
  },
  brightnessSlider: {
    height: 28,
    borderRadius: RADIUS.pill,
  },
  pickerActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
  },
  pickerActionBtn: {
    flex: 1,
    height: 44,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  pickerCancelText: {
    fontSize: 14,
    fontWeight: "600",
  },
  pickerApplyText: {
    fontSize: 14,
    fontWeight: "700",
  },
  warningMessages: {
    gap: 6,
  },
  warningLine: {
    fontSize: 14,
    lineHeight: 20,
  },
});
