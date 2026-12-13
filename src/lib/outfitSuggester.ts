import {
  normalizeHexColor,
  normalizeOptionArray,
  normalizeSeasonArray,
} from "@/constants/itemOptions";
import type { WardrobeItem } from "@/constants/wardrobe";

export type SuggestionOccasion = "casual" | "work" | "party";

export type OutfitFeedbackEntry = {
  id: string;
  itemIds: string[];
  occasion: string;
  liked: boolean;
  createdAt?: string;
};

export const FEEDBACK_LIKED_PAIR_WEIGHT = 2;
export const FEEDBACK_DISLIKED_PAIR_PENALTY = 3;
export const FEEDBACK_EXACT_LIKED_BONUS = 2;
export const FEEDBACK_EXACT_DISLIKED_PENALTY = 1000;

export type SuggestionWeather = {
  tempC: number;
  isRainy: boolean;
  conditionLabel?: string;
};

export type OutfitSuggestion =
  | {
      ok: true;
      occasion: SuggestionOccasion;
      occasionLabel: string;
      outfitName: string;
      summaryLine: string;
      items: WardrobeItem[];
    }
  | {
      ok: false;
      occasion: SuggestionOccasion;
      occasionLabel: string;
      reason: string;
    };

export const SUGGESTION_OCCASIONS: readonly {
  key: SuggestionOccasion;
  label: string;
}[] = [
  { key: "casual", label: "Casual" },
  { key: "work", label: "Work" },
  { key: "party", label: "Party" },
] as const;

const OCCASION_LABELS: Record<SuggestionOccasion, string> = {
  casual: "Casual",
  work: "Work",
  party: "Party",
};

const OCCASION_STYLE_PREFS: Record<
  SuggestionOccasion,
  { primary: string; secondary: string }
> = {
  casual: { primary: "casual", secondary: "sports" },
  work: { primary: "formal", secondary: "casual" },
  party: { primary: "party", secondary: "formal" },
};

const NEUTRAL_COLOR_NAMES = new Set([
  "black",
  "white",
  "grey",
  "gray",
  "beige",
  "cream",
  "navy",
  "brown",
]);

type HsvColor = {
  h: number; // 0..360
  s: number; // 0..1
  v: number; // 0..1
};

function getItemHex(item: WardrobeItem): string | null {
  return normalizeHexColor(item.colorHex) ?? normalizeHexColor(item.color);
}

function hexToRgb(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function rgbToHsv(r: number, g: number, b: number): HsvColor {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;

  let h = 0;
  if (delta > 1e-6) {
    if (max === rn) {
      h = 60 * (((gn - bn) / delta) % 6);
    } else if (max === gn) {
      h = 60 * ((bn - rn) / delta + 2);
    } else {
      h = 60 * ((rn - gn) / delta + 4);
    }
    if (h < 0) h += 360;
  }

  const s = max > 1e-6 ? delta / max : 0;
  return { h, s, v: max };
}

function getItemHsv(item: WardrobeItem): HsvColor | null {
  const hex = getItemHex(item);
  if (!hex) return null;
  const rgb = hexToRgb(hex);
  if (!rgb) return null;
  return rgbToHsv(rgb[0], rgb[1], rgb[2]);
}

function isNeutralColor(item: WardrobeItem): boolean {
  const hsv = getItemHsv(item);
  if (hsv) {
    // Black, white, grey
    if (hsv.v <= 0.16 || hsv.s <= 0.22) return true;
    // Navy blue (dark low-to-mid brightness blues)
    if (hsv.h >= 205 && hsv.h <= 255 && hsv.v <= 0.38) return true;
    // Cream / beige
    if (hsv.h >= 22 && hsv.h <= 55 && hsv.s <= 0.38 && hsv.v >= 0.55) {
      return true;
    }
    // Brown (warm low-to-medium value, muted orange/amber hues)
    if (hsv.h >= 12 && hsv.h <= 45 && hsv.s <= 0.72 && hsv.v <= 0.58) {
      return true;
    }
    // Bright/saturated non-neutral hex explicitly chosen overrides swatch label
    if (hsv.s >= 0.45 && hsv.v >= 0.35) return false;
  }

  const name = item.colorName?.trim().toLowerCase() ?? "";
  return NEUTRAL_COLOR_NAMES.has(name);
}

function isLightColor(item: WardrobeItem): boolean {
  const hsv = getItemHsv(item);
  if (hsv) {
    // Perceived brightness check on RGB + HSV lightness
    const hex = getItemHex(item);
    const rgb = hex ? hexToRgb(hex) : null;
    if (rgb) {
      const luminance = 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2];
      if (luminance >= 185) return true;
      if (luminance <= 140) return false;
    }
    return hsv.v >= 0.75 && hsv.s <= 0.38;
  }

  const name = item.colorName?.trim().toLowerCase() ?? "";
  return name === "white" || name === "beige" || name === "cream";
}

function circularHueDistance(h1: number, h2: number): number {
  const diff = Math.abs(h1 - h2);
  return Math.min(diff, 360 - diff);
}

function colorsClash(itemA: WardrobeItem, itemB: WardrobeItem): boolean {
  if (isNeutralColor(itemA) || isNeutralColor(itemB)) {
    return false;
  }
  const hsvA = getItemHsv(itemA);
  const hsvB = getItemHsv(itemB);
  if (!hsvA || !hsvB) return false;

  // Muted/pastel shades rarely clash harshly
  if (hsvA.s < 0.35 || hsvB.s < 0.35) return false;

  // Avoid pairing two distinct strong chromatic colors far apart on the hue wheel
  return circularHueDistance(hsvA.h, hsvB.h) > 45;
}

function fitsAnySelectedColor(
  candidate: WardrobeItem,
  selected: WardrobeItem[]
): boolean {
  return selected.every((piece) => !colorsClash(candidate, piece));
}

function isEthnicItem(item: WardrobeItem): boolean {
  const styles = normalizeOptionArray(item.style);
  return item.category === "ethnic" || styles.includes("ethnic");
}

function getWeatherBand(
  weather: SuggestionWeather | null
): "hot" | "mild" | "cold" {
  if (!weather) return "mild";
  if (weather.tempC >= 25) return "hot";
  if (weather.tempC < 15) return "cold";
  return "mild";
}

type LearnedFeedback = {
  hasFeedback: boolean;
  likedPairs: Map<string, number>;
  dislikedPairs: Map<string, number>;
  exactLikedKeys: Set<string>;
  exactDislikedKeys: Set<string>;
};

function makePairKey(idA: string, idB: string): string {
  return idA < idB ? `${idA}|${idB}` : `${idB}|${idA}`;
}

function makeOutfitSignature(itemIds: string[]): string {
  return Array.from(new Set(itemIds)).sort().join(",");
}

function buildLearnedFeedback(
  allItems: WardrobeItem[],
  feedback: OutfitFeedbackEntry[] | undefined,
  occasion: SuggestionOccasion
): LearnedFeedback {
  const likedPairs = new Map<string, number>();
  const dislikedPairs = new Map<string, number>();
  const exactLikedKeys = new Set<string>();
  const exactDislikedKeys = new Set<string>();

  if (!feedback || feedback.length === 0) {
    return {
      hasFeedback: false,
      likedPairs,
      dislikedPairs,
      exactLikedKeys,
      exactDislikedKeys,
    };
  }

  const validItemIds = new Set(allItems.map((item) => item.id));
  let validRowsCount = 0;

  for (const row of feedback) {
    if (!Array.isArray(row.itemIds) || row.itemIds.length === 0) continue;
    // Ignore feedback rows referencing any item the user has since deleted.
    const allPresent = row.itemIds.every((id) => validItemIds.has(id));
    if (!allPresent) continue;

    validRowsCount += 1;
    const uniqueIds = Array.from(new Set(row.itemIds));
    const pairTarget = row.liked ? likedPairs : dislikedPairs;

    for (let i = 0; i < uniqueIds.length; i += 1) {
      for (let j = i + 1; j < uniqueIds.length; j += 1) {
        const key = makePairKey(uniqueIds[i], uniqueIds[j]);
        pairTarget.set(key, (pairTarget.get(key) ?? 0) + 1);
      }
    }

    if (row.occasion.trim().toLowerCase() === occasion) {
      const signature = makeOutfitSignature(uniqueIds);
      if (row.liked) {
        exactLikedKeys.add(signature);
      } else {
        exactDislikedKeys.add(signature);
      }
    }
  }

  return {
    hasFeedback: validRowsCount > 0,
    likedPairs,
    dislikedPairs,
    exactLikedKeys,
    exactDislikedKeys,
  };
}

function scorePairFeedbackWithSelected(
  candidate: WardrobeItem,
  selected: WardrobeItem[],
  learned: LearnedFeedback
): number {
  if (!learned.hasFeedback || selected.length === 0) return 0;
  let delta = 0;
  for (const piece of selected) {
    const key = makePairKey(candidate.id, piece.id);
    delta += (learned.likedPairs.get(key) ?? 0) * FEEDBACK_LIKED_PAIR_WEIGHT;
    delta -=
      (learned.dislikedPairs.get(key) ?? 0) * FEEDBACK_DISLIKED_PAIR_PENALTY;
  }
  return delta;
}

function scoreItemBase(
  item: WardrobeItem,
  occasion: SuggestionOccasion,
  weatherBand: "hot" | "mild" | "cold",
  isRainy: boolean
): number {
  let score = 0;

  // +3 for matching preferred style (+1.5 for secondary style); empty style = 0.
  const styles = normalizeOptionArray(item.style);
  if (styles.length > 0) {
    const prefs = OCCASION_STYLE_PREFS[occasion];
    if (styles.includes(prefs.primary)) {
      score += 3;
    } else if (styles.includes(prefs.secondary)) {
      score += 1.5;
    } else if (occasion === "party" && styles.includes("ethnic")) {
      score += 3;
    }
  }

  // +2 if any selected season matches weather ("all-season" always fits); +2 for "rainy" in rain; empty season = 0.
  const seasons = normalizeSeasonArray(item.season);
  if (seasons.length > 0) {
    const isAllSeason = seasons.includes("all-season");
    const hasSummer = seasons.includes("summer");
    const hasWinter = seasons.includes("winter");

    if (weatherBand === "hot") {
      if (hasSummer || isAllSeason) {
        score += 2;
      } else if (hasWinter) {
        score -= 3;
      }
    } else if (weatherBand === "cold") {
      if (hasWinter || isAllSeason) {
        score += 2;
      } else if (hasSummer) {
        score -= 3;
      }
    } else {
      if (isAllSeason) {
        score += 2;
      } else if (hasSummer || hasWinter) {
        score += 1;
      }
    }

    if (isRainy && seasons.includes("rainy")) {
      score += 2;
    }
  }

  // +1 if favorite
  if (item.isFavorite) {
    score += 1;
  }

  return score;
}

function scoreItem(
  item: WardrobeItem,
  occasion: SuggestionOccasion,
  weatherBand: "hot" | "mild" | "cold",
  isRainy: boolean,
  jitterScale = 1.6
): number {
  // Slight jitter so Shuffle rotates through top-scoring pieces
  return (
    scoreItemBase(item, occasion, weatherBand, isRainy) +
    Math.random() * jitterScale
  );
}

function scoreCandidateOutfit(
  items: WardrobeItem[],
  occasion: SuggestionOccasion,
  weatherBand: "hot" | "mild" | "cold",
  isRainy: boolean,
  learned: LearnedFeedback
): number {
  let total = 0;
  for (const item of items) {
    total += scoreItemBase(item, occasion, weatherBand, isRainy);
  }

  for (let i = 0; i < items.length; i += 1) {
    for (let j = i + 1; j < items.length; j += 1) {
      const key = makePairKey(items[i].id, items[j].id);
      total += (learned.likedPairs.get(key) ?? 0) * FEEDBACK_LIKED_PAIR_WEIGHT;
      total -=
        (learned.dislikedPairs.get(key) ?? 0) * FEEDBACK_DISLIKED_PAIR_PENALTY;
    }
  }

  const signature = makeOutfitSignature(items.map((item) => item.id));
  if (learned.exactDislikedKeys.has(signature)) {
    total -= FEEDBACK_EXACT_DISLIKED_PENALTY;
  } else if (learned.exactLikedKeys.has(signature)) {
    total += FEEDBACK_EXACT_LIKED_BONUS;
  }

  total += Math.random() * 0.75;
  return total;
}

function pickBestCandidate(
  candidates: WardrobeItem[],
  selected: WardrobeItem[],
  occasion: SuggestionOccasion,
  weatherBand: "hot" | "mild" | "cold",
  isRainy: boolean,
  avoidSet: Set<string>,
  learned: LearnedFeedback,
  jitterScale = 1.6
): WardrobeItem | null {
  if (candidates.length === 0) return null;

  const nonClashing = candidates.filter((c) =>
    fitsAnySelectedColor(c, selected)
  );
  const pool = nonClashing.length > 0 ? nonClashing : candidates;

  let bestItem: WardrobeItem | null = null;
  let bestScore = Number.NEGATIVE_INFINITY;

  for (const item of pool) {
    let total = scoreItem(item, occasion, weatherBand, isRainy, jitterScale);
    total += scorePairFeedbackWithSelected(item, selected, learned);
    if (learned.hasFeedback && learned.exactDislikedKeys.size > 0) {
      const nextSignature = makeOutfitSignature([
        ...selected.map((piece) => piece.id),
        item.id,
      ]);
      if (learned.exactDislikedKeys.has(nextSignature)) {
        total -= FEEDBACK_EXACT_DISLIKED_PENALTY;
      }
    }
    if (avoidSet.has(item.id) && pool.length > 1) {
      total -= 1.25;
    }
    if (total > bestScore) {
      bestScore = total;
      bestItem = item;
    }
  }

  return bestItem;
}

function pickFootwear(
  shoesPool: WardrobeItem[],
  selected: WardrobeItem[],
  occasion: SuggestionOccasion,
  weatherBand: "hot" | "mild" | "cold",
  isRainy: boolean,
  avoidSet: Set<string>,
  learned: LearnedFeedback,
  jitterScale = 1.6
): WardrobeItem | null {
  if (shoesPool.length === 0) return null;
  if (isRainy) {
    const darkShoes = shoesPool.filter((shoe) => !isLightColor(shoe));
    if (darkShoes.length > 0) {
      return pickBestCandidate(
        darkShoes,
        selected,
        occasion,
        weatherBand,
        isRainy,
        avoidSet,
        learned,
        jitterScale
      );
    }
  }
  return pickBestCandidate(
    shoesPool,
    selected,
    occasion,
    weatherBand,
    isRainy,
    avoidSet,
    learned,
    jitterScale
  );
}

function pickOptionalOuterwear(
  outerwear: WardrobeItem[],
  chosen: WardrobeItem[],
  occasion: SuggestionOccasion,
  weatherBand: "hot" | "mild" | "cold",
  isRainy: boolean,
  avoidSet: Set<string>,
  learned: LearnedFeedback,
  jitterScale = 1.6
): WardrobeItem | null {
  if (outerwear.length === 0 || weatherBand === "hot") return null;
  if (weatherBand === "mild" && Math.random() >= 0.5) return null;
  return pickBestCandidate(
    outerwear,
    chosen,
    occasion,
    weatherBand,
    isRainy,
    avoidSet,
    learned,
    jitterScale
  );
}

function dressFitsOccasion(
  dress: WardrobeItem,
  occasion: SuggestionOccasion
): boolean {
  const styles = normalizeOptionArray(dress.style);
  if (styles.length === 0) return true;
  if (occasion === "casual") {
    return styles.includes("casual") || styles.includes("sports");
  }
  if (occasion === "work") {
    return styles.includes("formal") || styles.includes("casual");
  }
  return (
    styles.includes("party") ||
    styles.includes("formal") ||
    styles.includes("casual")
  );
}

function formatOutfitName(
  occasion: SuggestionOccasion,
  weather: SuggestionWeather | null,
  isEthnicOutfit: boolean
): string {
  const occasionLabel = OCCASION_LABELS[occasion];
  if (isEthnicOutfit) return "Festive Ethnic Look";
  if (weather?.isRainy) return `Rainy ${occasionLabel} Fit`;
  if (weather && weather.tempC >= 25) return `Sunny ${occasionLabel} Fit`;
  if (weather && weather.tempC < 15) return `Layered ${occasionLabel} Fit`;
  return `${occasionLabel} Look`;
}

function formatSummaryLine(
  occasion: SuggestionOccasion,
  weather: SuggestionWeather | null
): string {
  const parts = [OCCASION_LABELS[occasion]];
  if (weather) {
    parts.push(`${Math.round(weather.tempC)}°C`);
    if (weather.conditionLabel?.trim()) {
      parts.push(weather.conditionLabel.trim());
    }
  }
  return parts.join(" · ");
}

function sameItemSet(a: WardrobeItem[], avoidIds: Set<string>): boolean {
  if (avoidIds.size === 0 || a.length !== avoidIds.size) return false;
  return a.every((item) => avoidIds.has(item.id));
}

function buildStandardOutfit(
  tops: WardrobeItem[],
  bottoms: WardrobeItem[],
  shoes: WardrobeItem[],
  outerwear: WardrobeItem[],
  occasion: SuggestionOccasion,
  weatherBand: "hot" | "mild" | "cold",
  isRainy: boolean,
  avoidSet: Set<string>,
  learned: LearnedFeedback,
  jitterScale = 1.6
): WardrobeItem[] | null {
  if (tops.length === 0 || bottoms.length === 0 || shoes.length === 0) {
    return null;
  }

  const chosen: WardrobeItem[] = [];
  const top = pickBestCandidate(
    tops,
    chosen,
    occasion,
    weatherBand,
    isRainy,
    avoidSet,
    learned,
    jitterScale
  );
  if (!top) return null;
  chosen.push(top);

  const bottom = pickBestCandidate(
    bottoms,
    chosen,
    occasion,
    weatherBand,
    isRainy,
    avoidSet,
    learned,
    jitterScale
  );
  if (!bottom) return null;
  chosen.push(bottom);

  const layer = pickOptionalOuterwear(
    outerwear,
    chosen,
    occasion,
    weatherBand,
    isRainy,
    avoidSet,
    learned,
    jitterScale
  );
  if (layer) chosen.push(layer);

  const footwear = pickFootwear(
    shoes,
    chosen,
    occasion,
    weatherBand,
    isRainy,
    avoidSet,
    learned,
    jitterScale
  );
  if (!footwear) return null;
  chosen.push(footwear);

  return chosen;
}

function buildDressOutfit(
  dresses: WardrobeItem[],
  shoes: WardrobeItem[],
  outerwear: WardrobeItem[],
  occasion: SuggestionOccasion,
  weatherBand: "hot" | "mild" | "cold",
  isRainy: boolean,
  avoidSet: Set<string>,
  learned: LearnedFeedback,
  jitterScale = 1.6
): WardrobeItem[] | null {
  const fittingDresses = dresses.filter((d) => dressFitsOccasion(d, occasion));
  if (fittingDresses.length === 0 || shoes.length === 0) {
    return null;
  }

  const chosen: WardrobeItem[] = [];
  const dress = pickBestCandidate(
    fittingDresses,
    chosen,
    occasion,
    weatherBand,
    isRainy,
    avoidSet,
    learned,
    jitterScale
  );
  if (!dress) return null;
  chosen.push(dress);

  const layer = pickOptionalOuterwear(
    outerwear,
    chosen,
    occasion,
    weatherBand,
    isRainy,
    avoidSet,
    learned,
    jitterScale
  );
  if (layer) chosen.push(layer);

  const footwear = pickFootwear(
    shoes,
    chosen,
    occasion,
    weatherBand,
    isRainy,
    avoidSet,
    learned,
    jitterScale
  );
  if (!footwear) return null;
  chosen.push(footwear);

  return chosen;
}

function buildEthnicOutfit(
  ethnicItems: WardrobeItem[],
  weatherBand: "hot" | "mild" | "cold",
  isRainy: boolean,
  avoidSet: Set<string>,
  learned: LearnedFeedback,
  jitterScale = 1.6
): WardrobeItem[] | null {
  if (ethnicItems.length === 0) return null;

  const mainEthnic = ethnicItems.filter((i) => i.category === "ethnic");
  const ethnicTops = ethnicItems.filter((i) => i.category === "tops");
  const ethnicBottoms = ethnicItems.filter((i) => i.category === "bottoms");
  const ethnicDresses = ethnicItems.filter((i) => i.category === "dresses");
  const ethnicOuterwear =
    weatherBand === "hot"
      ? []
      : ethnicItems.filter((i) => i.category === "outerwear");
  const ethnicShoes = ethnicItems.filter((i) => i.category === "footwear");

  // Prefer full ethnic set piece if available (kurta, saree, lehenga, sherwani, etc.)
  if (mainEthnic.length > 0) {
    const primary = pickBestCandidate(
      mainEthnic,
      [],
      "party",
      weatherBand,
      isRainy,
      avoidSet,
      learned,
      jitterScale
    );
    if (!primary) return null;
    const chosen: WardrobeItem[] = [primary];

    if (weatherBand === "cold" && ethnicOuterwear.length > 0) {
      const layer = pickBestCandidate(
        ethnicOuterwear,
        chosen,
        "party",
        weatherBand,
        isRainy,
        avoidSet,
        learned,
        jitterScale
      );
      if (layer) chosen.push(layer);
    }

    if (ethnicShoes.length > 0) {
      const shoe = pickFootwear(
        ethnicShoes,
        chosen,
        "party",
        weatherBand,
        isRainy,
        avoidSet,
        learned,
        jitterScale
      );
      if (shoe) chosen.push(shoe);
    }
    return chosen;
  }

  // Otherwise ethnic-styled dress or ethnic-styled separates (still strictly 100% ethnic)
  if (ethnicDresses.length > 0 && ethnicShoes.length > 0) {
    return buildDressOutfit(
      ethnicDresses,
      ethnicShoes,
      ethnicOuterwear,
      "party",
      weatherBand,
      isRainy,
      avoidSet,
      learned,
      jitterScale
    );
  }

  if (
    ethnicTops.length > 0 &&
    ethnicBottoms.length > 0 &&
    ethnicShoes.length > 0
  ) {
    return buildStandardOutfit(
      ethnicTops,
      ethnicBottoms,
      ethnicShoes,
      ethnicOuterwear,
      "party",
      weatherBand,
      isRainy,
      avoidSet,
      learned,
      jitterScale
    );
  }

  return null;
}

export function suggestOutfit(
  allItems: WardrobeItem[],
  weather: SuggestionWeather | null,
  occasion: SuggestionOccasion = "casual",
  options?: {
    avoidItemIds?: string[];
    feedback?: OutfitFeedbackEntry[];
  }
): OutfitSuggestion {
  const occasionLabel = OCCASION_LABELS[occasion];
  if (allItems.length === 0) {
    return {
      ok: false,
      occasion,
      occasionLabel,
      reason: "Add clothes to your wardrobe to get suggestions.",
    };
  }

  const weatherBand = getWeatherBand(weather);
  const isRainy = Boolean(weather?.isRainy);
  const avoidSet = new Set(options?.avoidItemIds ?? []);
  const learned = buildLearnedFeedback(allItems, options?.feedback, occasion);

  // Strict separation: ethnic wear is only for party and never mixed with non-ethnic items.
  const nonEthnicItems = allItems.filter((item) => !isEthnicItem(item));
  const ethnicItems =
    occasion === "party" ? allItems.filter((item) => isEthnicItem(item)) : [];

  const tops = nonEthnicItems.filter((item) => item.category === "tops");
  const bottoms = nonEthnicItems.filter((item) => item.category === "bottoms");
  const dresses = nonEthnicItems.filter((item) => item.category === "dresses");
  const footwear = nonEthnicItems.filter((item) => item.category === "footwear");
  const outerwear =
    weatherBand === "hot"
      ? []
      : nonEthnicItems.filter((item) => item.category === "outerwear");

  type CandidateOutfit = { items: WardrobeItem[]; isEthnic: boolean };
  const candidates: CandidateOutfit[] = [];
  const attempts = learned.hasFeedback ? 8 : 3;

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const jitterScale =
      learned.hasFeedback && attempt % 2 === 1 ? 6.5 : 1.6;
    const standard = buildStandardOutfit(
      tops,
      bottoms,
      footwear,
      outerwear,
      occasion,
      weatherBand,
      isRainy,
      avoidSet,
      learned,
      jitterScale
    );
    if (standard) {
      candidates.push({ items: standard, isEthnic: false });
    }

    const dressLook = buildDressOutfit(
      dresses,
      footwear,
      outerwear,
      occasion,
      weatherBand,
      isRainy,
      avoidSet,
      learned,
      jitterScale
    );
    if (dressLook) {
      candidates.push({ items: dressLook, isEthnic: false });
    }

    if (occasion === "party" && ethnicItems.length > 0) {
      const ethnicLook = buildEthnicOutfit(
        ethnicItems,
        weatherBand,
        isRainy,
        avoidSet,
        learned,
        jitterScale
      );
      if (ethnicLook) {
        candidates.push({ items: ethnicLook, isEthnic: true });
      }
    }
  }

  if (candidates.length > 0) {
    const fresh = candidates.filter((c) => !sameItemSet(c.items, avoidSet));
    const pool = fresh.length > 0 ? fresh : candidates;

    let picked: CandidateOutfit;
    if (learned.hasFeedback) {
      picked = pool[0];
      let bestScore = Number.NEGATIVE_INFINITY;
      for (const candidate of pool) {
        const candidateScore = scoreCandidateOutfit(
          candidate.items,
          occasion,
          weatherBand,
          isRainy,
          learned
        );
        if (candidateScore > bestScore) {
          bestScore = candidateScore;
          picked = candidate;
        }
      }
    } else {
      picked = pool[Math.floor(Math.random() * pool.length)];
    }

    return {
      ok: true,
      occasion,
      occasionLabel,
      outfitName: formatOutfitName(occasion, weather, picked.isEthnic),
      summaryLine: formatSummaryLine(occasion, weather),
      items: picked.items,
    };
  }

  // Friendly, accurate missing-item guidance (no fake data).
  const hasFittingDress = dresses.some((d) => dressFitsOccasion(d, occasion));
  if (tops.length === 0 && bottoms.length === 0 && !hasFittingDress) {
    return {
      ok: false,
      occasion,
      occasionLabel,
      reason: "Add at least one top and one bottom to get suggestions.",
    };
  }
  if (tops.length === 0 && !hasFittingDress) {
    return {
      ok: false,
      occasion,
      occasionLabel,
      reason: "Add at least one top (or dress) to get suggestions.",
    };
  }
  if (bottoms.length === 0 && !hasFittingDress) {
    return {
      ok: false,
      occasion,
      occasionLabel,
      reason: "Add at least one bottom to get suggestions.",
    };
  }
  if (footwear.length === 0) {
    return {
      ok: false,
      occasion,
      occasionLabel,
      reason: "Add at least one pair of shoes to get suggestions.",
    };
  }

  return {
    ok: false,
    occasion,
    occasionLabel,
    reason: "Add at least one top and one bottom to get suggestions.",
  };
}

const SUGGESTION_SLOT_ORDER: Record<string, number> = {
  tops: 0,
  dresses: 0,
  ethnic: 0,
  bottoms: 1,
  footwear: 2,
  outerwear: 3,
  bags: 4,
  accessories: 5,
};

export function buildSuggestionFromItems(
  selectedItems: WardrobeItem[],
  weather: SuggestionWeather | null,
  occasion: SuggestionOccasion
): OutfitSuggestion {
  const occasionLabel = OCCASION_LABELS[occasion];
  if (selectedItems.length === 0) {
    return {
      ok: false,
      occasion,
      occasionLabel,
      reason: "Add clothes to your wardrobe to get suggestions.",
    };
  }

  const ordered = [...selectedItems].sort(
    (a, b) =>
      (SUGGESTION_SLOT_ORDER[a.category] ?? 9) -
      (SUGGESTION_SLOT_ORDER[b.category] ?? 9)
  );
  const categories = new Set(ordered.map((item) => item.category));
  const hasTopAndBottom = categories.has("tops") && categories.has("bottoms");
  const hasDress = categories.has("dresses");
  const hasEthnic = ordered.some(isEthnicItem);

  if (!hasTopAndBottom && !hasDress && !hasEthnic) {
    return {
      ok: false,
      occasion,
      occasionLabel,
      reason: "Invalid outfit combination.",
    };
  }

  if (hasEthnic && !ordered.every(isEthnicItem)) {
    return {
      ok: false,
      occasion,
      occasionLabel,
      reason: "Cannot mix ethnic wear with non-ethnic pieces.",
    };
  }

  return {
    ok: true,
    occasion,
    occasionLabel,
    outfitName: formatOutfitName(occasion, weather, hasEthnic),
    summaryLine: formatSummaryLine(occasion, weather),
    items: ordered,
  };
}

/**
 * Finds a replacement outfit after a thumbs-down that is distinct from the
 * current outfit and not an exact match for any previously disliked outfit
 * for the same occasion. Returns null when no other combination exists.
 */
export function suggestOutfitAfterDislike(
  allItems: WardrobeItem[],
  weather: SuggestionWeather | null,
  occasion: SuggestionOccasion,
  currentItemIds: string[],
  feedback?: OutfitFeedbackEntry[]
): (OutfitSuggestion & { ok: true }) | null {
  if (allItems.length === 0) return null;

  const currentSig = makeOutfitSignature(currentItemIds);
  const learned = buildLearnedFeedback(allItems, feedback, occasion);

  const isFreshNonDisliked = (items: WardrobeItem[]): boolean => {
    const sig = makeOutfitSignature(items.map((item) => item.id));
    return sig !== currentSig && !learned.exactDislikedKeys.has(sig);
  };

  const quick = suggestOutfit(allItems, weather, occasion, {
    avoidItemIds: currentItemIds,
    feedback,
  });
  if (quick.ok && isFreshNonDisliked(quick.items)) {
    return quick;
  }

  const weatherBand = getWeatherBand(weather);
  const isRainy = Boolean(weather?.isRainy);
  const nonEthnic = allItems.filter((item) => !isEthnicItem(item));
  const ethnic =
    occasion === "party" ? allItems.filter((item) => isEthnicItem(item)) : [];

  const tops = nonEthnic.filter((i) => i.category === "tops");
  const bottoms = nonEthnic.filter((i) => i.category === "bottoms");
  const dresses = nonEthnic
    .filter((i) => i.category === "dresses")
    .filter((d) => dressFitsOccasion(d, occasion));
  const footwear = nonEthnic.filter((i) => i.category === "footwear");
  const outerwear =
    weatherBand === "hot"
      ? []
      : nonEthnic.filter((i) => i.category === "outerwear");

  const layerChoices: (WardrobeItem | null)[] =
    weatherBand === "cold" && outerwear.length > 0
      ? [...outerwear, null]
      : weatherBand === "mild" && outerwear.length > 0
        ? [null, ...outerwear]
        : [null];

  let bestCombo: { items: WardrobeItem[]; score: number; isEthnic: boolean } | null =
    null;
  let checked = 0;
  const MAX_CHECKS = 500;

  const consider = (combo: WardrobeItem[], isEthnic: boolean) => {
    if (checked >= MAX_CHECKS) return;
    checked += 1;
    if (!isFreshNonDisliked(combo)) return;
    let total = scoreCandidateOutfit(
      combo,
      occasion,
      weatherBand,
      isRainy,
      learned
    );
    // Slightly prefer harmonious colors over clashing fallbacks
    let clashCount = 0;
    for (let i = 0; i < combo.length; i += 1) {
      for (let j = i + 1; j < combo.length; j += 1) {
        if (colorsClash(combo[i], combo[j])) clashCount += 1;
      }
    }
    total -= clashCount * 4;
    if (!bestCombo || total > bestCombo.score) {
      bestCombo = { items: combo, score: total, isEthnic };
    }
  };

  for (const top of tops) {
    for (const bottom of bottoms) {
      for (const shoe of footwear) {
        for (const layer of layerChoices) {
          const combo = layer ? [top, bottom, layer, shoe] : [top, bottom, shoe];
          consider(combo, false);
          if (checked >= MAX_CHECKS) break;
        }
        if (checked >= MAX_CHECKS) break;
      }
      if (checked >= MAX_CHECKS) break;
    }
    if (checked >= MAX_CHECKS) break;
  }

  for (const dress of dresses) {
    for (const shoe of footwear) {
      for (const layer of layerChoices) {
        const combo = layer ? [dress, layer, shoe] : [dress, shoe];
        consider(combo, false);
        if (checked >= MAX_CHECKS) break;
      }
      if (checked >= MAX_CHECKS) break;
    }
    if (checked >= MAX_CHECKS) break;
  }

  if (occasion === "party" && ethnic.length > 0) {
    const mainEthnic = ethnic.filter((i) => i.category === "ethnic");
    const ethnicTops = ethnic.filter((i) => i.category === "tops");
    const ethnicBottoms = ethnic.filter((i) => i.category === "bottoms");
    const ethnicDresses = ethnic
      .filter((i) => i.category === "dresses")
      .filter((d) => dressFitsOccasion(d, "party"));
    const ethnicShoes = ethnic.filter((i) => i.category === "footwear");
    const ethnicOuterwear =
      weatherBand === "hot"
        ? []
        : ethnic.filter((i) => i.category === "outerwear");
    const ethnicLayers: (WardrobeItem | null)[] =
      weatherBand === "cold" && ethnicOuterwear.length > 0
        ? [...ethnicOuterwear, null]
        : [null];

    for (const main of mainEthnic) {
      const shoesOpt: (WardrobeItem | null)[] =
        ethnicShoes.length > 0 ? ethnicShoes : [null];
      for (const shoe of shoesOpt) {
        for (const layer of ethnicLayers) {
          const combo = [main, ...(layer ? [layer] : []), ...(shoe ? [shoe] : [])];
          consider(combo, true);
          if (checked >= MAX_CHECKS) break;
        }
        if (checked >= MAX_CHECKS) break;
      }
      if (checked >= MAX_CHECKS) break;
    }

    for (const dress of ethnicDresses) {
      for (const shoe of ethnicShoes) {
        consider([dress, shoe], true);
        if (checked >= MAX_CHECKS) break;
      }
      if (checked >= MAX_CHECKS) break;
    }

    for (const top of ethnicTops) {
      for (const bottom of ethnicBottoms) {
        for (const shoe of ethnicShoes) {
          consider([top, bottom, shoe], true);
          if (checked >= MAX_CHECKS) break;
        }
        if (checked >= MAX_CHECKS) break;
      }
      if (checked >= MAX_CHECKS) break;
    }
  }

  if (!bestCombo) return null;
  const chosen: { items: WardrobeItem[]; score: number; isEthnic: boolean } =
    bestCombo;

  return {
    ok: true,
    occasion,
    occasionLabel: OCCASION_LABELS[occasion],
    outfitName: formatOutfitName(occasion, weather, chosen.isEthnic),
    summaryLine: formatSummaryLine(occasion, weather),
    items: chosen.items,
  };
}
