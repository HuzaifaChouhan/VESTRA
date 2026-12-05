import type { Ionicons } from "@expo/vector-icons";
import type * as ImagePicker from "expo-image-picker";
import type { ComponentProps } from "react";

import type { Category } from "@/constants/wardrobe";

export type ColorSwatch = {
  name: string;
  hex: string;
};

export const SWATCHES: ColorSwatch[] = [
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

export const CATEGORY_ICONS: Record<Category, ComponentProps<typeof Ionicons>["name"]> = {
  Tops: "shirt-outline",
  Bottoms: "swap-vertical-outline",
  Outerwear: "snow-outline",
  Shoes: "footsteps-outline",
  Accessories: "bag-handle-outline",
};

export const ITEM_IMAGE_PICKER_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ["images"],
  allowsEditing: true,
  aspect: [4, 5],
  quality: 0.7,
};
