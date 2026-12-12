import { File, Paths } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { Platform } from "react-native";

import { supabase } from "@/lib/supabase";

const MAX_INPUT_DIMENSION = 1280;
const RESIZE_JPEG_QUALITY = 0.85;
const REQUEST_TIMEOUT_MS = 60_000;

const cutoutUriRegistry = new Set<string>();

export class DailyLimitReachedError extends Error {
  constructor(
    message = "You've used all your cutouts for today. Using your original photo."
  ) {
    super(message);
    this.name = "DailyLimitReachedError";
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
