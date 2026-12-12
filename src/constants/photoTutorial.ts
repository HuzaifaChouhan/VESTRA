import type { Ionicons } from "@expo/vector-icons";
import type { ImageSourcePropType } from "react-native";

export const PHOTO_TUTORIAL_STORAGE_KEY = "vestra.photoTutorialSeen.v1";

export type PhotoTutorialTip = {
  id: string;
  title: string;
  description: string;
  goodHint: string;
  badHint: string;
  goodIcon: keyof typeof Ionicons.glyphMap;
  badIcon: keyof typeof Ionicons.glyphMap;
  /**
   * Drop real images in assets/tutorial/ and replace `null` with:
   * require("@/assets/tutorial/<file>.png")
   */
  goodImage: ImageSourcePropType | null;
  badImage: ImageSourcePropType | null;
};

export const PHOTO_TUTORIAL_TIPS: readonly PhotoTutorialTip[] = [
  {
    id: "light",
    title: "Use good light",
    description: "Shoot in bright, even light so colors look true.",
    goodHint: "Bright daylight",
    badHint: "Dim or harsh shadows",
    goodIcon: "sunny-outline",
    badIcon: "moon-outline",
    goodImage: require("@/assets/tutorial/light-good.png.webp"),
    badImage: require("@/assets/tutorial/light-bad.png.webp"),
  },
  {
    id: "whole",
    title: "Show the whole item",
    description: "Keep sleeves, hems, and shoes completely inside the frame.",
    goodHint: "Full item in frame",
    badHint: "Edges cut off",
    goodIcon: "scan-outline",
    badIcon: "crop-outline",
    goodImage: require("@/assets/tutorial/whole-good.png.webp"),
    badImage: require("@/assets/tutorial/whole-bad.png.webp"),
  },
  {
    id: "background",
    title: "Flat or hanging, plain wall",
    description: "Lay it flat or hang it cleanly against a plain background.",
    goodHint: "Plain backdrop",
    badHint: "Cluttered room or bed",
    goodIcon: "shirt-outline",
    badIcon: "layers-outline",
    goodImage: require("@/assets/tutorial/background-good.png.webp"),
    badImage: require("@/assets/tutorial/background-bad.png.webp"),
  },
  {
    id: "single",
    title: "One item per photo",
    description: "Snap each piece by itself so cutouts stay sharp.",
    goodHint: "Single garment only",
    badHint: "Full outfit or pile",
    goodIcon: "checkmark-circle-outline",
    badIcon: "copy-outline",
    goodImage: require("@/assets/tutorial/single-good.png.webp"),
    badImage: require("@/assets/tutorial/single-bad.png.webp"),
  },
] as const;
