import {
  normalizeHexColor,
  normalizeOptionArray,
  normalizeSeasonArray,
} from "@/constants/itemOptions";
import type { WardrobeItem } from "@/constants/wardrobe";

export type SuggestionOccasion = "casual" | "work" | "party";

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

function scoreItem(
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

  // Slight jitter so Shuffle rotates through top-scoring pieces
  score += Math.random() * 1.6;
  return score;
}

function pickBestCandidate(
  candidates: WardrobeItem[],
  selected: WardrobeItem[],
  occasion: SuggestionOccasion,
  weatherBand: "hot" | "mild" | "cold",
  isRainy: boolean,
  avoidSet: Set<string>
): WardrobeItem | null {
  if (candidates.length === 0) return null;

  const nonClashing = candidates.filter((c) =>
    fitsAnySelectedColor(c, selected)
  );
  const pool = nonClashing.length > 0 ? nonClashing : candidates;

  let bestItem: WardrobeItem | null = null;
  let bestScore = Number.NEGATIVE_INFINITY;

  for (const item of pool) {
    let total = scoreItem(item, occasion, weatherBand, isRainy);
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
  avoidSet: Set<string>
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
        avoidSet
      );
    }
  }
  return pickBestCandidate(
    shoesPool,
    selected,
    occasion,
    weatherBand,
    isRainy,
    avoidSet
  );
}

function pickOptionalOuterwear(
  outerwear: WardrobeItem[],
  chosen: WardrobeItem[],
  occasion: SuggestionOccasion,
  weatherBand: "hot" | "mild" | "cold",
  isRainy: boolean,
  avoidSet: Set<string>
): WardrobeItem | null {
  if (outerwear.length === 0 || weatherBand === "hot") return null;
  if (weatherBand === "mild" && Math.random() >= 0.5) return null;
  return pickBestCandidate(
    outerwear,
    chosen,
    occasion,
    weatherBand,
    isRainy,
    avoidSet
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
  avoidSet: Set<string>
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
    avoidSet
  );
  if (!top) return null;
  chosen.push(top);

  const bottom = pickBestCandidate(
    bottoms,
    chosen,
    occasion,
    weatherBand,
    isRainy,
    avoidSet
  );
  if (!bottom) return null;
  chosen.push(bottom);

  const layer = pickOptionalOuterwear(
    outerwear,
    chosen,
    occasion,
    weatherBand,
    isRainy,
    avoidSet
  );
  if (layer) chosen.push(layer);

  const footwear = pickFootwear(
    shoes,
    chosen,
    occasion,
    weatherBand,
    isRainy,
    avoidSet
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
  avoidSet: Set<string>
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
    avoidSet
  );
  if (!dress) return null;
  chosen.push(dress);

  const layer = pickOptionalOuterwear(
    outerwear,
    chosen,
    occasion,
    weatherBand,
    isRainy,
    avoidSet
  );
  if (layer) chosen.push(layer);

  const footwear = pickFootwear(
    shoes,
    chosen,
    occasion,
    weatherBand,
    isRainy,
    avoidSet
  );
  if (!footwear) return null;
  chosen.push(footwear);

  return chosen;
}

function buildEthnicOutfit(
  ethnicItems: WardrobeItem[],
  weatherBand: "hot" | "mild" | "cold",
  isRainy: boolean,
  avoidSet: Set<string>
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
      avoidSet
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
        avoidSet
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
        avoidSet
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
      avoidSet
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
      avoidSet
    );
  }

  return null;
}

export function suggestOutfit(
  allItems: WardrobeItem[],
  weather: SuggestionWeather | null,
  occasion: SuggestionOccasion = "casual",
  options?: { avoidItemIds?: string[] }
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

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const standard = buildStandardOutfit(
      tops,
      bottoms,
      footwear,
      outerwear,
      occasion,
      weatherBand,
      isRainy,
      avoidSet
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
      avoidSet
    );
    if (dressLook) {
      candidates.push({ items: dressLook, isEthnic: false });
    }

    if (occasion === "party" && ethnicItems.length > 0) {
      const ethnicLook = buildEthnicOutfit(
        ethnicItems,
        weatherBand,
        isRainy,
        avoidSet
      );
      if (ethnicLook) {
        candidates.push({ items: ethnicLook, isEthnic: true });
      }
    }
  }

  if (candidates.length > 0) {
    const fresh = candidates.filter((c) => !sameItemSet(c.items, avoidSet));
    const pool = fresh.length > 0 ? fresh : candidates;
    const picked = pool[Math.floor(Math.random() * pool.length)];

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
