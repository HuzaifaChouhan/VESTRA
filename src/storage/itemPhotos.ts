import { File } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { Platform } from "react-native";

import { isCutoutUri } from "@/lib/aiService";
import { supabase } from "@/lib/supabase";

const BUCKET = "item-photos";
const MAX_DIMENSION = 1000;
const JPEG_QUALITY = 0.78;
const SIGNED_URL_TTL_SECONDS = 60 * 60; // 1 hour

export function getItemPhotoPath(
  userId: string,
  itemId: string,
  extension: "jpg" | "png" = "jpg"
) {
  return `${userId}/${itemId}.${extension}`;
}

export function getProfileAvatarPath(userId: string) {
  return `${userId}/avatar-${Date.now()}.jpg`;
}

async function readBytesForUpload(uri: string): Promise<ArrayBuffer> {
  if (Platform.OS === "web") {
    const response = await fetch(uri);
    return await response.arrayBuffer();
  }
  return await new File(uri).arrayBuffer();
}

async function compressAndUploadJpeg(
  path: string,
  localUri: string,
  maxDimension: number,
  quality: number
): Promise<string> {
  const rendered = await ImageManipulator.manipulate(localUri, {
    maxWidth: maxDimension,
    maxHeight: maxDimension,
  }).renderAsync();

  const compressed = await rendered.saveAsync({
    format: SaveFormat.JPEG,
    compress: quality,
  });

  const bytes = await readBytesForUpload(compressed.uri);

  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, bytes, {
      contentType: "image/jpeg",
      upsert: true,
    });

  if (error) {
    throw new Error(error.message);
  }

  return path;
}

export async function uploadItemPhoto(
  userId: string,
  itemId: string,
  localUri: string
): Promise<string> {
  if (isCutoutUri(localUri)) {
    const path = getItemPhotoPath(userId, itemId, "png");
    const bytes = await readBytesForUpload(localUri);

    const { error } = await supabase.storage
      .from(BUCKET)
      .upload(path, bytes, {
        contentType: "image/png",
        upsert: true,
      });

    if (error) {
      throw new Error(error.message);
    }

    return path;
  }

  return compressAndUploadJpeg(
    getItemPhotoPath(userId, itemId, "jpg"),
    localUri,
    MAX_DIMENSION,
    JPEG_QUALITY
  );
}

export async function uploadProfileAvatar(
  userId: string,
  localUri: string
): Promise<string> {
  return compressAndUploadJpeg(
    getProfileAvatarPath(userId),
    localUri,
    600,
    0.82
  );
}

export async function deleteItemPhoto(path: string): Promise<void> {
  const { error } = await supabase.storage.from(BUCKET).remove([path]);
  if (error) {
    console.warn(`Failed to delete photo "${path}":`, error.message);
  }
}

export async function getSignedItemPhotoUrl(
  path: string
): Promise<string | undefined> {
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(path, SIGNED_URL_TTL_SECONDS);

  if (error) {
    console.warn(`Failed to sign photo URL for "${path}":`, error.message);
    return undefined;
  }

  return data?.signedUrl;
}

export async function getSignedItemPhotoUrls(
  paths: string[]
): Promise<Map<string, string>> {
  const uniquePaths = Array.from(new Set(paths.filter(Boolean)));
  const urlMap = new Map<string, string>();
  if (uniquePaths.length === 0) return urlMap;

  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrls(uniquePaths, SIGNED_URL_TTL_SECONDS);

  if (error) {
    console.warn("Failed to sign photo URLs:", error.message);
    return urlMap;
  }

  for (const entry of data ?? []) {
    if (entry.path && entry.signedUrl) {
      urlMap.set(entry.path, entry.signedUrl);
    }
  }

  return urlMap;
}
