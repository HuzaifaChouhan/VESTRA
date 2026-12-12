import type { ImageSourcePropType } from "react-native";

import {
  CATEGORIES,
  formatCategoryLabel,
  type Category,
} from "@/constants/wardrobe";

export type ClosetRailCategory = "All" | "Favorites" | Category;

export const CLOSET_RAIL_CATEGORIES: readonly ClosetRailCategory[] = [
  "All",
  "Favorites",
  ...CATEGORIES,
];

/**
 * Maps each Wardrobe rail category to its hanging garment image.
 * Categories without a dedicated asset reuse the existing all.png hanger image.
 */
export const CLOSET_RAIL_IMAGES: Record<
  ClosetRailCategory,
  ImageSourcePropType
> = {
  All: require("@/assets/closet/all.png"),
  Favorites: require("@/assets/closet/favorites.png"),
  tops: require("@/assets/closet/tops.png"),
  bottoms: require("@/assets/closet/bottoms.png"),
  dresses: require("@/assets/closet/all.png"),
  ethnic: require("@/assets/closet/all.png"),
  outerwear: require("@/assets/closet/outerwear.png"),
  footwear: require("@/assets/closet/footwear.png"),
  bags: require("@/assets/closet/all.png"),
  accessories: require("@/assets/closet/all.png"),
};

export function getClosetRailLabel(category: ClosetRailCategory): string {
  if (category === "All" || category === "Favorites") return category;
  return formatCategoryLabel(category);
}
