export type Category = "Tops" | "Bottoms" | "Outerwear" | "Shoes" | "Accessories";

export const CATEGORIES: Category[] = [
  "Tops",
  "Bottoms",
  "Outerwear",
  "Shoes",
  "Accessories",
];

export type WardrobeItem = {
  id: string;
  name: string;
  category: Category;
  color: string; // hex, used for the placeholder tile
  colorName: string;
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
