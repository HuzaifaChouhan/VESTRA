import { File, Paths } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { Platform } from "react-native";

import { supabase } from "@/lib/supabase";

const MAX_INPUT_DIMENSION = 1280;
const RESIZE_JPEG_QUALITY = 0.85;
const REQUEST_TIMEOUT_MS = 60_000;

const CATEGORY_MAP: Record<string, string> = {
  tops: "tops",
  bottoms: "bottoms",
  outerwear: "outerwear",
  shoes: "footwear",
  footwear: "footwear",
  dresses: "dresses",
  ethnic: "ethnic",
  bags: "bags",
  accessories: "accessories",
};

const cutoutUriRegistry = new Set<string>();

export class DailyLimitReachedError extends Error {
  constructor(
    message = "You've used all your cutouts for today. Using your original photo."
  ) {
    super(message);
    this.name = "DailyLimitReachedError";
  }
}

export function mapAppCategoryToServiceCategory(
  category?: string | null
): string | undefined {
  if (!category) return undefined;
  return CATEGORY_MAP[category.trim().toLowerCase()];
}

export function isCutoutUri(uri: string): boolean {
  return cutoutUriRegistry.has(uri);
}

/**
 * Downscale a local photo to at most 1280px (JPEG 0.85), send it to the AI
 * background-removal service, and return a local URI for the cutout PNG.
 */
export async function removeBackground(
  imageUri: string,
  category?: string,
  signal?: AbortSignal
): Promise<string> {
  const serviceCategory = mapAppCategoryToServiceCategory(category);
  const path = serviceCategory
    ? `/remove-background?category=${encodeURIComponent(serviceCategory)}`
    : "/remove-background";
  const rawBaseUrl = process.env.EXPO_PUBLIC_AI_SERVICE_URL?.trim();
  const baseUrl = rawBaseUrl ? rawBaseUrl.replace(/\/+$/, "") : "";
  const endpoint = baseUrl ? `${baseUrl}${path}` : path;

  console.log("[aiService] removeBackground:", {
    url: endpoint,
    category: serviceCategory ?? null,
  });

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

    const formData = new FormData();
    if (Platform.OS === "web") {
      const fileRes = await fetch(resized.uri);
      const blob = await fileRes.blob();
      formData.append("file", blob, "photo.jpg");
    } else {
      formData.append("file", new File(resized.uri), "photo.jpg");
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
    return localUri;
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
