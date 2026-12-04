import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { useState } from "react";
import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { CATEGORIES, type Category } from "@/data/sampleItems";
import { useTheme } from "@/theme/ThemeProvider";
import { useWardrobe } from "@/wardrobe/WardrobeProvider";

const SWATCHES = [
  { name: "White", hex: "#F1ECE2" },
  { name: "Black", hex: "#2B272C" },
  { name: "Grey", hex: "#8C8794" },
  { name: "Beige", hex: "#C9B79C" },
  { name: "Brown", hex: "#8A5A3C" },
  { name: "Blue", hex: "#5B7DB1" },
  { name: "Green", hex: "#7D8460" },
  { name: "Red", hex: "#C8453B" },
  { name: "Yellow", hex: "#E8B84A" },
  { name: "Purple", hex: "#A074F5" },
  { name: "Pink", hex: "#E59AB5" },
];

const PICKER_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ["images"],
  allowsEditing: true,
  aspect: [4, 5],
  quality: 0.7,
};

export default function AddItemScreen() {
  const { colors } = useTheme();
  const { addItem } = useWardrobe();

  const [imageUri, setImageUri] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [category, setCategory] = useState<Category>("Tops");
  const [swatch, setSwatch] = useState(SWATCHES[0]);
  const [error, setError] = useState("");

  async function pickFromGallery() {
    const result = await ImagePicker.launchImageLibraryAsync(PICKER_OPTIONS);
    if (!result.canceled) setImageUri(result.assets[0].uri);
  }

  async function takePhoto() {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Camera permission needed", "Allow camera access to take a photo.");
      return;
    }
    const result = await ImagePicker.launchCameraAsync(PICKER_OPTIONS);
    if (!result.canceled) setImageUri(result.assets[0].uri);
  }

  function save() {
    if (name.trim() === "") {
      setError("Give this item a name.");
      return;
    }
    addItem({
      name: name.trim(),
      category,
      color: swatch.hex,
      colorName: swatch.name,
      imageUri: imageUri ?? undefined,
    });
    router.back();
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
          <Image source={{ uri: imageUri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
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
          { color: colors.text, backgroundColor: colors.surface, borderColor: error ? colors.danger : colors.border },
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

      {/* Save */}
      <Pressable
        onPress={save}
        style={({ pressed }) => [
          styles.save,
          { backgroundColor: colors.primary },
          pressed && { opacity: 0.85 },
        ]}
      >
        <Text style={[styles.saveText, { color: colors.onPrimary }]}>Save item</Text>
      </Pressable>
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
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  chip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  chipText: { fontSize: 13, fontWeight: "600" },
  swatch: { width: 40, height: 40, borderRadius: 20 },
  save: {
    height: 52,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 32,
  },
  saveText: { fontSize: 16, fontWeight: "700" },
});