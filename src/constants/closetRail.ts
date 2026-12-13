import type { ImageSourcePropType } from "react-native";

import {
  CATEGORIES,
  formatCategoryLabel,
  type Category,
} from "@/constants/wardrobe";

export type ClosetRailCategory = "All" | "Favorites" | Category;

export type ClosetRailImageTransform = {
  /** Uniform visual scale inside the garment box so every piece feels balanced. */
  scale: number;
  /** Vertical offset as a fraction of garment box height (+ shifts down) to align hooks. */
  offsetYRatio: number;
};

export const CLOSET_RAIL_CATEGORIES: readonly ClosetRailCategory[] = [
  "All",
  "Favorites",
  ...CATEGORIES,
];

export const CLOSET_RAIL_FALLBACK_IMAGE: ImageSourcePropType = require("@/assets/closet/all.png");

/**
 * Maps each Wardrobe rail category to its hanging garment image.
 * Use getClosetRailImage() when rendering so missing entries fall back safely.
 */
export const CLOSET_RAIL_IMAGES: Partial<
  Record<ClosetRailCategory, ImageSourcePropType>
> = {
  All: require("@/assets/closet/all.png"),
  Favorites: require("@/assets/closet/favorites.png"),
  tops: require("@/assets/closet/tops.png"),
  bottoms: require("@/assets/closet/bottoms.png"),
  dresses: require("@/assets/closet/dresses.png"),
  ethnic: require("@/assets/closet/ethnic.png"),
  outerwear: require("@/assets/closet/outerwear.png"),
  footwear: require("@/assets/closet/footwear.png"),
  bags: require("@/assets/closet/bags.png"),
  accessories: require("@/assets/closet/accessories.png"),
};

const DEFAULT_IMAGE_TRANSFORM: ClosetRailImageTransform = {
  scale: 1,
  offsetYRatio: 0,
};

/**
 * Per-category visual scale and hook-alignment overrides in config so 1:1
 * assets match the portrait 2:3 assets and align hooks at the rail baseline.
 */
export const CLOSET_RAIL_IMAGE_TRANSFORMS: Partial<
  Record<ClosetRailCategory, Partial<ClosetRailImageTransform>>
> = {
  dresses: { scale: 0.95, offsetYRatio: -0.008 },
  ethnic: { scale: 0.95, offsetYRatio: -0.004 },
  bags: { scale: 0.86, offsetYRatio: 0.006 },
  accessories: { scale: 1, offsetYRatio: 0 },
};

/** Returns the image for a rail category, falling back to the placeholder if missing. */
export function getClosetRailImage(
  category: ClosetRailCategory
): ImageSourcePropType {
  return CLOSET_RAIL_IMAGES[category] ?? CLOSET_RAIL_FALLBACK_IMAGE;
}

/** Returns the configured scale and vertical hook-alignment offset for a rail category. */
export function getClosetRailImageTransform(
  category: ClosetRailCategory
): ClosetRailImageTransform {
  const override = CLOSET_RAIL_IMAGE_TRANSFORMS[category];
  return {
    scale: override?.scale ?? DEFAULT_IMAGE_TRANSFORM.scale,
    offsetYRatio:
      override?.offsetYRatio ?? DEFAULT_IMAGE_TRANSFORM.offsetYRatio,
  };
}

export function getClosetRailLabel(category: ClosetRailCategory): string {
  if (category === "All" || category === "Favorites") return category;
  return formatCategoryLabel(category);
}
