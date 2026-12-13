import { File, Paths } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { Platform } from "react-native";

import type { WardrobeItem } from "@/constants/wardrobe";
import type {
  OutfitFeedbackEntry,
  SuggestionOccasion,
  SuggestionWeather,
} from "@/lib/outfitSuggester";
import { supabase } from "@/lib/supabase";

const MAX_INPUT_DIMENSION = 1280;
const RESIZE_JPEG_QUALITY = 0.85;
const REQUEST_TIMEOUT_MS = 60_000;
const STYLE_REQUEST_TIMEOUT_MS = 20_000;
const STYLE_MAX_ITEMS = 60;
const STYLE_MAX_DISLIKED_HINTS = 10;

const cutoutUriRegistry = new Set<string>();

export class DailyLimitReachedError extends Error {
  constructor(
    message = "You've used all your cutouts for today. Using your original photo."
  ) {
    super(message);
    this.name = "DailyLimitReachedError";
  }
}

export class StyleDailyLimitError extends Error {
  constructor(message = "You have used your AI styles for today.") {
    super(message);
    this.name = "StyleDailyLimitError";
  }
}

export function isCutoutUri(uri: string): boolean {
  return cutoutUriRegistry.has(uri);
}

async function resizeImageToJpeg(imageUri: string): Promise<string> {
  const context = ImageManipulator.manipulate(imageUri, {
    maxWidth: MAX_INPUT_DIMENSION,
    maxHeight: MAX_INPUT_DIMENSION,
  });
  const rendered = await context.renderAsync();
  const resized = await rendered.saveAsync({
    format: SaveFormat.JPEG,
    compress: RESIZE_JPEG_QUALITY,
  });
  context.release();
  rendered.release();
  return resized.uri;
}

export type CutOffSide = "top" | "bottom" | "left" | "right";

export type CutoutResult = {
  uri: string;
  cutOff: boolean;
  cutOffSides: CutOffSide[];
};

const VALID_CUTOFF_SIDES = new Set<CutOffSide>([
  "top",
  "bottom",
  "left",
  "right",
]);

/**
 * Downscale a local photo to at most 1280px (JPEG 0.85), send it to the AI
 * background-removal service, and return the cutout PNG URI and cut-off metadata.
 */
export async function removeBackground(
  imageUri: string,
  signal?: AbortSignal
): Promise<CutoutResult> {
  const path = "/remove-background";
  const rawBaseUrl = process.env.EXPO_PUBLIC_AI_SERVICE_URL?.trim();
  const baseUrl = rawBaseUrl ? rawBaseUrl.replace(/\/+$/, "") : "";
  const endpoint = baseUrl ? `${baseUrl}${path}` : path;

  console.log("[aiService] removeBackground:", { url: endpoint });

  let httpStatus: number | undefined;
  let responseText = "";
  let didTimeout = false;

  const controller = new AbortController();
  const handleExternalAbort = () => controller.abort();
  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  try {
    if (!rawBaseUrl) {
      throw new Error("AI service URL missing");
    }
    if (rawBaseUrl.includes("your-local-ip")) {
      throw new Error("AI service URL is using placeholder value");
    }

    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();
    const accessToken = session?.access_token?.trim();
    if (sessionError || !accessToken) {
      throw new Error(sessionError?.message || "No active session");
    }

    const resizedUri = await resizeImageToJpeg(imageUri);

    const formData = new FormData();
    if (Platform.OS === "web") {
      const fileRes = await fetch(resizedUri);
      const blob = await fileRes.blob();
      formData.append("file", blob, "photo.jpg");
    } else {
      formData.append("file", new File(resizedUri), "photo.jpg");
    }

    if (signal) {
      if (signal.aborted) {
        throw new Error("Request aborted.");
      }
      signal.addEventListener("abort", handleExternalAbort);
    }

    timeoutId = setTimeout(() => {
      didTimeout = true;
      controller.abort();
    }, REQUEST_TIMEOUT_MS);

    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      body: formData,
      signal: controller.signal,
    });
    httpStatus = response.status;

    if (!response.ok) {
      responseText = await response.text().catch(() => "");
      if (httpStatus === 429) {
        throw new DailyLimitReachedError();
      }
      const detail = responseText ? `: ${responseText}` : "";
      throw new Error(`HTTP ${httpStatus}${detail}`);
    }

    const pngBuffer = await response.arrayBuffer();
    if (pngBuffer.byteLength === 0) {
      throw new Error("Background removal returned an empty image.");
    }

    let localUri: string;
    if (Platform.OS === "web") {
      const pngBlob = new Blob([pngBuffer], { type: "image/png" });
      localUri = URL.createObjectURL(pngBlob);
    } else {
      const outFile = new File(
        Paths.cache,
        `cutout-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.png`
      );
      outFile.create({ intermediates: true, overwrite: true });
      await outFile.write(new Uint8Array(pngBuffer));
      localUri = outFile.uri;
    }

    cutoutUriRegistry.add(localUri);

    const cutOffHeader = response.headers.get("X-Cut-Off")?.trim().toLowerCase();
    const rawSides = response.headers.get("X-Cut-Off-Sides") ?? "";
    const cutOffSides = rawSides
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter((s): s is CutOffSide =>
        VALID_CUTOFF_SIDES.has(s as CutOffSide)
      );
    const cutOff = cutOffHeader === "true" || cutOffSides.length > 0;

    return { uri: localUri, cutOff, cutOffSides };
  } catch (err) {
    if (signal?.aborted && !didTimeout) {
      throw err instanceof Error ? err : new Error("Request aborted.");
    }

    const failure = didTimeout
      ? new Error("Request timed out after 60s")
      : err instanceof Error
        ? err
        : new Error(String(err));

    console.warn("[aiService] removeBackground failed:", {
      url: endpoint,
      status: httpStatus ?? null,
      responseText: responseText || null,
      error: failure.message,
    });

    throw failure;
  } finally {
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
    }
    signal?.removeEventListener("abort", handleExternalAbort);
  }
}

export type AnalyzedItemColors = {
  color: string;
  colorHex: string | null;
};

/**
 * Detect the dominant color name and hex from a cutout PNG or photo.
 * Returns null silently on missing auth, network errors, timeouts, or non-2xx responses.
 */
export async function analyzeItem(
  imageUri: string,
  signal?: AbortSignal
): Promise<AnalyzedItemColors | null> {
  const rawBaseUrl = process.env.EXPO_PUBLIC_AI_SERVICE_URL?.trim();
  if (!rawBaseUrl || rawBaseUrl.includes("your-local-ip")) {
    return null;
  }
  const baseUrl = rawBaseUrl.replace(/\/+$/, "");
  const endpoint = `${baseUrl}/analyze-item`;

  const controller = new AbortController();
  const handleExternalAbort = () => controller.abort();
  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  try {
    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();
    const accessToken = session?.access_token?.trim();
    if (sessionError || !accessToken) {
      return null;
    }

    const filename = isCutoutUri(imageUri) ? "cutout.png" : "photo.jpg";
    const formData = new FormData();
    if (Platform.OS === "web") {
      const fileRes = await fetch(imageUri);
      const blob = await fileRes.blob();
      formData.append("file", blob, filename);
    } else {
      formData.append("file", new File(imageUri), filename);
    }

    if (signal) {
      if (signal.aborted) {
        return null;
      }
      signal.addEventListener("abort", handleExternalAbort);
    }

    timeoutId = setTimeout(() => controller.abort(), 30_000);

    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      body: formData,
      signal: controller.signal,
    });

    if (!response.ok) {
      return null;
    }

    const payload = (await response.json()) as {
      color?: unknown;
      color_hex?: unknown;
    };
    if (typeof payload.color !== "string" || !payload.color.trim()) {
      return null;
    }

    const colorHex =
      typeof payload.color_hex === "string" && payload.color_hex.trim()
        ? payload.color_hex.trim().toUpperCase()
        : null;

    return {
      color: payload.color.trim(),
      colorHex,
    };
  } catch {
    return null;
  } finally {
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
    }
    signal?.removeEventListener("abort", handleExternalAbort);
  }
}

export type PhotoQualityIssue = "dark" | "blurry";

export type PhotoQualityResult = {
  ok: boolean;
  issues: PhotoQualityIssue[];
  brightness: number;
  sharpness: number;
};

/**
 * Fast brightness/sharpness check via /check-photo before running background removal.
 * Returns null silently on missing auth, network errors, timeouts, or non-2xx responses.
 */
export async function checkPhotoQuality(
  imageUri: string,
  signal?: AbortSignal
): Promise<PhotoQualityResult | null> {
  const rawBaseUrl = process.env.EXPO_PUBLIC_AI_SERVICE_URL?.trim();
  if (!rawBaseUrl || rawBaseUrl.includes("your-local-ip")) {
    return null;
  }
  const baseUrl = rawBaseUrl.replace(/\/+$/, "");
  const endpoint = `${baseUrl}/check-photo`;

  const controller = new AbortController();
  const handleExternalAbort = () => controller.abort();
  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  try {
    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();
    const accessToken = session?.access_token?.trim();
    if (sessionError || !accessToken) {
      return null;
    }

    if (signal?.aborted) {
      return null;
    }

    const resizedUri = await resizeImageToJpeg(imageUri);
    const formData = new FormData();
    if (Platform.OS === "web") {
      const fileRes = await fetch(resizedUri);
      const blob = await fileRes.blob();
      formData.append("file", blob, "photo.jpg");
    } else {
      formData.append("file", new File(resizedUri), "photo.jpg");
    }

    if (signal) {
      if (signal.aborted) {
        return null;
      }
      signal.addEventListener("abort", handleExternalAbort);
    }

    timeoutId = setTimeout(() => controller.abort(), 10_000);

    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      body: formData,
      signal: controller.signal,
    });

    if (!response.ok) {
      return null;
    }

    const payload = (await response.json()) as {
      ok?: unknown;
      issues?: unknown;
      brightness?: unknown;
      sharpness?: unknown;
    };

    const issues: PhotoQualityIssue[] = Array.isArray(payload.issues)
      ? payload.issues.filter(
          (entry): entry is PhotoQualityIssue =>
            entry === "dark" || entry === "blurry"
        )
      : [];
    const ok = typeof payload.ok === "boolean" ? payload.ok : issues.length === 0;
    const brightness =
      typeof payload.brightness === "number" && Number.isFinite(payload.brightness)
        ? payload.brightness
        : 0;
    const sharpness =
      typeof payload.sharpness === "number" && Number.isFinite(payload.sharpness)
        ? payload.sharpness
        : 0;

    return { ok, issues, brightness, sharpness };
  } catch {
    return null;
  } finally {
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
    }
    signal?.removeEventListener("abort", handleExternalAbort);
  }
}

export type StyleOutfitAIResult = {
  itemIds: string[];
  reason: string;
  tips: string[];
};

function selectItemsForStyling(
  items: WardrobeItem[],
  occasion: SuggestionOccasion
): WardrobeItem[] {
  if (items.length <= STYLE_MAX_ITEMS) return items;

  const preferredStyle =
    occasion === "work" ? "formal" : occasion === "party" ? "party" : "casual";

  const buckets = new Map<string, WardrobeItem[]>();
  for (const item of items) {
    const list = buckets.get(item.category) ?? [];
    list.push(item);
    buckets.set(item.category, list);
  }

  for (const list of buckets.values()) {
    list.sort((a, b) => {
      const scoreA =
        (a.isFavorite ? 2 : 0) + (a.style.includes(preferredStyle) ? 3 : 0);
      const scoreB =
        (b.isFavorite ? 2 : 0) + (b.style.includes(preferredStyle) ? 3 : 0);
      return scoreB - scoreA;
    });
  }

  // Round-robin across categories so every clothing slot stays represented within 60 items.
  const selected: WardrobeItem[] = [];
  const queues = Array.from(buckets.values());
  let round = 0;
  while (selected.length < STYLE_MAX_ITEMS) {
    let addedInRound = false;
    for (const queue of queues) {
      if (round < queue.length) {
        selected.push(queue[round]);
        addedInRound = true;
        if (selected.length >= STYLE_MAX_ITEMS) break;
      }
    }
    if (!addedInRound) break;
    round += 1;
  }

  return selected;
}

/**
 * Request an AI-styled outfit from POST /style-outfit using text metadata only (no images).
 * Throws StyleDailyLimitError on HTTP 429 or Error on other failures so the caller can fall back.
 */
export async function styleOutfitWithAI(params: {
  occasion: SuggestionOccasion;
  weather: SuggestionWeather | null;
  items: WardrobeItem[];
  feedback?: OutfitFeedbackEntry[];
  signal?: AbortSignal;
}): Promise<StyleOutfitAIResult> {
  const rawBaseUrl = process.env.EXPO_PUBLIC_AI_SERVICE_URL?.trim();
  if (!rawBaseUrl) {
    throw new Error("AI service URL missing");
  }
  if (rawBaseUrl.includes("your-local-ip")) {
    throw new Error("AI service URL is using placeholder value");
  }

  const baseUrl = rawBaseUrl.replace(/\/+$/, "");
  const endpoint = `${baseUrl}/style-outfit`;

  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();
  const accessToken = session?.access_token?.trim();
  if (sessionError || !accessToken) {
    throw new Error(sessionError?.message || "No active session");
  }

  const boundedItems = selectItemsForStyling(params.items, params.occasion);
  if (boundedItems.length === 0) {
    throw new Error("No wardrobe items available.");
  }

  const sentIds = new Set(boundedItems.map((item) => item.id));
  const dislikedOutfits = (params.feedback ?? [])
    .filter(
      (entry) =>
        !entry.liked &&
        entry.itemIds.length > 0 &&
        entry.itemIds.every((id) => sentIds.has(id))
    )
    .slice(0, STYLE_MAX_DISLIKED_HINTS)
    .map((entry) => entry.itemIds);

  const controller = new AbortController();
  const handleExternalAbort = () => controller.abort();
  let didTimeout = false;
  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  try {
    if (params.signal) {
      if (params.signal.aborted) {
        throw new Error("Request aborted.");
      }
      params.signal.addEventListener("abort", handleExternalAbort);
    }

    timeoutId = setTimeout(() => {
      didTimeout = true;
      controller.abort();
    }, STYLE_REQUEST_TIMEOUT_MS);

    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        occasion: params.occasion,
        weather: params.weather
          ? {
              temp_c: params.weather.tempC,
              is_rainy: params.weather.isRainy,
              condition: params.weather.conditionLabel ?? "",
            }
          : null,
        items: boundedItems.map((item) => ({
          id: item.id,
          name: item.name,
          category: item.category,
          type: item.type ?? null,
          color_name: item.colorName,
          style: item.style,
          season: item.season,
          is_favorite: Boolean(item.isFavorite),
        })),
        disliked_outfits: dislikedOutfits,
      }),
      signal: controller.signal,
    });

    if (response.status === 429) {
      throw new StyleDailyLimitError();
    }

    if (!response.ok) {
      const responseText = await response.text().catch(() => "");
      throw new Error(`HTTP ${response.status}${responseText ? `: ${responseText}` : ""}`);
    }

    const payload = (await response.json()) as {
      item_ids?: unknown;
      reason?: unknown;
      tips?: unknown;
    };

    const itemIds = Array.isArray(payload.item_ids)
      ? payload.item_ids.filter(
          (id): id is string => typeof id === "string" && id.trim().length > 0
        )
      : [];
    const reason =
      typeof payload.reason === "string" ? payload.reason.trim() : "";
    const tips = Array.isArray(payload.tips)
      ? payload.tips
          .filter(
            (tip): tip is string => typeof tip === "string" && tip.trim().length > 0
          )
          .map((tip) => tip.trim())
          .slice(0, 2)
      : [];

    if (itemIds.length === 0) {
      throw new Error("Invalid AI outfit payload.");
    }

    return { itemIds, reason, tips };
  } catch (err) {
    if (err instanceof StyleDailyLimitError) {
      throw err;
    }
    if (didTimeout) {
      throw new Error("AI styling timed out.");
    }
    throw err instanceof Error ? err : new Error(String(err));
  } finally {
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
    }
    params.signal?.removeEventListener("abort", handleExternalAbort);
  }
}
