export type Category =
  | "tops"
  | "bottoms"
  | "dresses"
  | "ethnic"
  | "outerwear"
  | "footwear"
  | "bags"
  | "accessories";

export const CATEGORIES: Category[] = [
  "tops",
  "bottoms",
  "dresses",
  "ethnic",
  "outerwear",
  "footwear",
  "bags",
  "accessories",
];

export const CATEGORY_LABELS: Record<Category, string> = {
  tops: "Tops",
  bottoms: "Bottoms",
  dresses: "Dresses",
  ethnic: "Ethnic wear",
  outerwear: "Outerwear",
  footwear: "Shoes",
  bags: "Bags",
  accessories: "Accessories",
};

const LEGACY_CATEGORY_MAP: Record<string, Category> = {
  tops: "tops",
  top: "tops",
  bottoms: "bottoms",
  bottom: "bottoms",
  dresses: "dresses",
  dress: "dresses",
  ethnic: "ethnic",
  "ethnic wear": "ethnic",
  outerwear: "outerwear",
  footwear: "footwear",
  shoes: "footwear",
  shoe: "footwear",
  bags: "bags",
  bag: "bags",
  accessories: "accessories",
  accessory: "accessories",
};

/** Normalize legacy/mixed-case category values to canonical DB values. */
export function normalizeCategory(value?: string | null): Category {
  if (!value) return "tops";
  const key = value.trim().toLowerCase();
  return LEGACY_CATEGORY_MAP[key] ?? "tops";
}

export function formatCategoryLabel(category?: string | null): string {
  return CATEGORY_LABELS[normalizeCategory(category)];
}

export type WardrobeItem = {
  id: string;
  name: string;
  category: Category;
  type?: string | null;
  color: string; // nearest swatch hex (or placeholder tile color)
  colorName: string; // nearest color name used for search & filters
  colorHex?: string | null; // exact hex from custom picker or color detection
  style?: string | null;
  season?: string | null;
  brand?: string | null;
  size?: string | null;
  notes?: string | null;
  imagePath?: string | null;
  imageUri?: string; // signed URL or local preview URI
  isFavorite?: boolean;
};

export type Outfit = {
  id: string;
  name: string;
  occasion: string;
  itemIds: string[];
  isFavorite?: boolean;
  createdAt?: string;
};

export const OUTFIT_OCCASIONS = [
  "Everyday",
  "Work",
  "Casual",
  "Dinner",
  "Formal",
  "Sport",
  "Travel",
] as const;
