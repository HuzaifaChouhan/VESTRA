import type { Ionicons } from "@expo/vector-icons";
import type * as ImagePicker from "expo-image-picker";
import type { ComponentProps } from "react";

import {
  formatCategoryLabel,
  normalizeCategory,
  type Category,
  type WardrobeItem,
} from "@/constants/wardrobe";

export type ColorSwatch = {
  name: string;
  hex: string;
};

export const ITEM_IMAGE_BG = "#FFFFFF";
export const ITEM_IMAGE_BORDER = "#E5E5E5";

export const SWATCHES: ColorSwatch[] = [
  { name: "White", hex: "#F1ECE2" },
  { name: "Black", hex: "#2B272C" },
  { name: "Grey", hex: "#8C8794" },
  { name: "Beige", hex: "#C9B79C" },
  { name: "Brown", hex: "#8A5A3C" },
  { name: "Blue", hex: "#5B7DB1" },
  { name: "Navy", hex: "#1E2B4D" },
  { name: "Teal", hex: "#2E8B8B" },
  { name: "Green", hex: "#7D8460" },
  { name: "Red", hex: "#C8453B" },
  { name: "Maroon", hex: "#7A242D" },
  { name: "Orange", hex: "#E8853A" },
  { name: "Yellow", hex: "#E8B84A" },
  { name: "Purple", hex: "#A074F5" },
  { name: "Pink", hex: "#E59AB5" },
];

export const CATEGORY_ICONS: Record<Category, ComponentProps<typeof Ionicons>["name"]> = {
  tops: "shirt-outline",
  bottoms: "swap-vertical-outline",
  dresses: "woman-outline",
  ethnic: "sparkles-outline",
  outerwear: "snow-outline",
  footwear: "footsteps-outline",
  bags: "bag-handle-outline",
  accessories: "watch-outline",
};

export const ITEM_TYPES_BY_CATEGORY: Record<Category, readonly string[]> = {
  tops: [
    "shirt",
    "t-shirt",
    "polo",
    "blouse",
    "top",
    "crop top",
    "kurti",
    "sweater",
    "hoodie",
    "tank",
  ],
  bottoms: [
    "jeans",
    "trousers",
    "shorts",
    "skirt",
    "leggings",
    "joggers",
    "palazzo",
  ],
  dresses: ["dress", "gown", "jumpsuit", "co-ord set"],
  ethnic: [
    "kurta",
    "saree",
    "lehenga",
    "salwar suit",
    "sherwani",
    "dupatta",
    "nehru jacket",
  ],
  outerwear: ["jacket", "blazer", "coat", "shrug", "cardigan"],
  footwear: [
    "sneakers",
    "formal shoes",
    "heels",
    "flats",
    "sandals",
    "boots",
    "loafers",
    "slippers",
  ],
  bags: ["handbag", "backpack", "sling bag", "clutch", "tote"],
  accessories: [
    "watch",
    "jewelry",
    "belt",
    "scarf",
    "cap",
    "sunglasses",
    "wallet",
    "tie",
  ],
};

export const ITEM_STYLES = [
  "casual",
  "formal",
  "party",
  "ethnic",
  "sports",
] as const;

export const ITEM_SEASONS = ["summer", "winter", "rainy", "all-season"] as const;

export function normalizeOptionArray(value: unknown): string[] {
  const rawList = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? [value]
      : [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const entry of rawList) {
    if (typeof entry !== "string") continue;
    const cleaned = entry.trim().toLowerCase();
    if (!cleaned || seen.has(cleaned)) continue;
    seen.add(cleaned);
    result.push(cleaned);
  }
  return result;
}

export function normalizeSeasonArray(value: unknown): string[] {
  const normalized = normalizeOptionArray(value).map((s) =>
    s === "all season" ? "all-season" : s
  );
  return Array.from(new Set(normalized));
}

export function formatOptionLabel(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (trimmed.toLowerCase() === "all-season" || trimmed.toLowerCase() === "all season") {
    return "All season";
  }
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

export function resolveSwatch(value?: string | null): ColorSwatch | undefined {
  const normalized = value?.trim().toLowerCase();
  if (!normalized) return undefined;
  return SWATCHES.find(
    (s) =>
      s.name.toLowerCase() === normalized || s.hex.toLowerCase() === normalized
  );
}

function parseHexRgb(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

export function normalizeHexColor(value?: string | null): string | null {
  if (!value) return null;
  const clean = value.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return `#${clean.toUpperCase()}`;
  }
  return null;
}

/** Find the closest swatch name to an arbitrary #RRGGBB color using weighted RGB distance. */
export function findNearestColorSwatch(hex: string): ColorSwatch {
  const rgb = parseHexRgb(hex);
  if (!rgb) return SWATCHES[0];

  let best = SWATCHES[0];
  let bestDist = Number.POSITIVE_INFINITY;
  for (const swatch of SWATCHES) {
    const candidate = parseHexRgb(swatch.hex);
    if (!candidate) continue;
    const rMean = (rgb[0] + candidate[0]) / 2;
    const dr = rgb[0] - candidate[0];
    const dg = rgb[1] - candidate[1];
    const db = rgb[2] - candidate[2];
    const dist =
      (2 + rMean / 256) * dr * dr +
      4 * dg * dg +
      (2 + (255 - rMean) / 256) * db * db;
    if (dist < bestDist) {
      bestDist = dist;
      best = swatch;
    }
  }
  return best;
}

export function getItemDisplayColor(
  item: Pick<WardrobeItem, "color" | "colorHex">
): string {
  return normalizeHexColor(item.colorHex) ?? item.color;
}

export function formatItemKindLabel(
  item: Pick<WardrobeItem, "category" | "type">
): string {
  if (item.type?.trim()) {
    return formatOptionLabel(item.type);
  }
  return formatCategoryLabel(normalizeCategory(item.category));
}

export const ITEM_IMAGE_PICKER_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ["images"],
  allowsEditing: true,
  aspect: [4, 5],
  quality: 0.7,
};
