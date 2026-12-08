import type { ImageSourcePropType } from "react-native";

import { CATEGORIES, type Category } from "@/constants/wardrobe";

export type ClosetRailCategory = "All" | "Favorites" | Category;

export const CLOSET_RAIL_CATEGORIES: readonly ClosetRailCategory[] = [
  "All",
  "Favorites",
  ...CATEGORIES,
];

/**
 * Maps each Wardrobe rail category to its hanging garment image.
 * Replace any entry below with a category-specific asset whenever ready.
 */
export const CLOSET_RAIL_IMAGES: Record<
  ClosetRailCategory,
  ImageSourcePropType
> = {
  All: require("@/assets/closet/all.png"),
  Favorites: require("@/assets/closet/favorites.png"),
  Tops: require("@/assets/closet/tops.png"),
  Bottoms: require("@/assets/closet/bottoms.png"),
  Outerwear: require("@/assets/closet/outerwear.png"),
  Shoes: require("@/assets/closet/footwear.png"),
  Accessories: require("@/assets/closet/all.png"),
};
