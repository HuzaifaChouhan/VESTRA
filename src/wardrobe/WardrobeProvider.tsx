import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { Alert } from "react-native";

import { useAuth } from "@/auth/AuthProvider";
import {
  normalizeOptionArray,
  normalizeSeasonArray,
} from "@/constants/itemOptions";
import {
  normalizeCategory,
  type WardrobeItem,
} from "@/constants/wardrobe";
import { supabase } from "@/lib/supabase";
import type {
  OutfitFeedbackEntry,
  SuggestionOccasion,
} from "@/lib/outfitSuggester";
import {
  deleteItemPhoto,
  getSignedItemPhotoUrl,
  getSignedItemPhotoUrls,
  uploadItemPhoto,
} from "@/storage/itemPhotos";

const ITEM_SELECT_COLUMNS =
  "id, name, category, type, color, color_name, color_hex, style, season, brand, size, notes, image_path, is_favorite";

type ItemRow = {
  id: string;
  name: string;
  category: string;
  type: string | null;
  color: string;
  color_name: string;
  color_hex: string | null;
  style: string[] | string | null;
  season: string[] | string | null;
  brand: string | null;
  size: string | null;
  notes: string | null;
  image_path: string | null;
  is_favorite: boolean;
};

type OutfitFeedbackRow = {
  id: string;
  item_ids: string[] | null;
  occasion: string;
  liked: boolean;
  created_at: string;
};

type WardrobeContextValue = {
  items: WardrobeItem[];
  outfitFeedback: OutfitFeedbackEntry[];
  isLoading: boolean;
  error: string | null;
  refreshItems: () => Promise<boolean>;
  submitOutfitFeedback: (input: {
    itemIds: string[];
    occasion: SuggestionOccasion;
    liked: boolean;
  }) => Promise<void>;
  addItem: (item: Omit<WardrobeItem, "id">) => Promise<void>;
  updateItem: (
    id: string,
    updates: Partial<Omit<WardrobeItem, "id">>
  ) => Promise<void>;
  deleteItem: (id: string) => Promise<void>;
  toggleFavorite: (id: string) => Promise<void>;
};

const WardrobeContext = createContext<WardrobeContextValue | null>(null);

function mapRowToItem(row: ItemRow, signedUrl?: string): WardrobeItem {
  return {
    id: row.id,
    name: row.name,
    category: normalizeCategory(row.category),
    type: row.type,
    color: row.color,
    colorName: row.color_name,
    colorHex: row.color_hex,
    style: normalizeOptionArray(row.style),
    season: normalizeSeasonArray(row.season),
    brand: row.brand,
    size: row.size,
    notes: row.notes,
    imagePath: row.image_path,
    imageUri: signedUrl,
    isFavorite: Boolean(row.is_favorite),
  };
}

export function WardrobeProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const [items, setItems] = useState<WardrobeItem[]>([]);
  const [outfitFeedback, setOutfitFeedback] = useState<OutfitFeedbackEntry[]>(
    []
  );
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshOutfitFeedback = useCallback(async (): Promise<void> => {
    if (!userId) {
      setOutfitFeedback([]);
      return;
    }

    try {
      const { data, error: fetchError } = await supabase
        .from("outfit_feedback")
        .select("id, item_ids, occasion, liked, created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });

      if (fetchError) {
        console.warn("[WardrobeProvider] Failed to load outfit_feedback:", fetchError.message);
        return;
      }

      const rows = (data ?? []) as OutfitFeedbackRow[];
      setOutfitFeedback(
        rows.map((row) => ({
          id: row.id,
          itemIds: Array.isArray(row.item_ids) ? row.item_ids : [],
          occasion: row.occasion,
          liked: Boolean(row.liked),
          createdAt: row.created_at,
        }))
      );
    } catch (err) {
      console.warn(
        "[WardrobeProvider] Unexpected error loading outfit_feedback:",
        err instanceof Error ? err.message : String(err)
      );
    }
  }, [userId]);

  const refreshItems = useCallback(async (): Promise<boolean> => {
    if (!userId) {
      setItems([]);
      setError(null);
      setIsLoading(false);
      return true;
    }

    setIsLoading(true);
    setError(null);

    try {
      const { data, error: fetchError } = await supabase
        .from("items")
        .select(ITEM_SELECT_COLUMNS)
        .eq("user_id", userId)
        .order("created_at", { ascending: true });

      if (fetchError) {
        setError(fetchError.message);
        return false;
      }

      const rows = (data ?? []) as ItemRow[];
      const paths = rows
        .map((row) => row.image_path)
        .filter((path): path is string => Boolean(path));
      const signedUrls = await getSignedItemPhotoUrls(paths);

      setItems(
        rows.map((row) =>
          mapRowToItem(
            row,
            row.image_path ? signedUrls.get(row.image_path) : undefined
          )
        )
      );
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load wardrobe.");
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    void refreshItems();
  }, [refreshItems]);

  useEffect(() => {
    void refreshOutfitFeedback();
  }, [refreshOutfitFeedback]);

  const submitOutfitFeedback = useCallback(
    async (input: {
      itemIds: string[];
      occasion: SuggestionOccasion;
      liked: boolean;
    }): Promise<void> => {
      if (!userId) return;

      const cleanIds = Array.from(new Set(input.itemIds));
      if (cleanIds.length === 0) return;

      const signature = [...cleanIds].sort().join(",");
      const alreadyRecorded = outfitFeedback.some(
        (entry) =>
          entry.occasion.trim().toLowerCase() === input.occasion &&
          entry.liked === input.liked &&
          [...entry.itemIds].sort().join(",") === signature
      );
      if (alreadyRecorded) return;

      const optimisticRow: OutfitFeedbackEntry = {
        id: `local-${Date.now()}`,
        itemIds: cleanIds,
        occasion: input.occasion,
        liked: input.liked,
        createdAt: new Date().toISOString(),
      };
      setOutfitFeedback((current) => [optimisticRow, ...current]);

      try {
        const { error: insertError } = await supabase
          .from("outfit_feedback")
          .insert({
            user_id: userId,
            item_ids: cleanIds,
            occasion: input.occasion,
            liked: input.liked,
          });

        if (insertError) {
          console.warn(
            "[WardrobeProvider] Failed to save outfit_feedback:",
            insertError.message
          );
          return;
        }

        await refreshOutfitFeedback();
      } catch (err) {
        console.warn(
          "[WardrobeProvider] Unexpected error saving outfit_feedback:",
          err instanceof Error ? err.message : String(err)
        );
      }
    },
    [outfitFeedback, refreshOutfitFeedback, userId]
  );

  async function addItem(item: Omit<WardrobeItem, "id">) {
    if (!userId) {
      throw new Error("You must be signed in to add items.");
    }

    const { data, error: insertError } = await supabase
      .from("items")
      .insert({
        user_id: userId,
        name: item.name,
        category: normalizeCategory(item.category),
        type: item.type ?? null,
        color: item.color,
        color_name: item.colorName,
        color_hex: item.colorHex ?? null,
        style: normalizeOptionArray(item.style),
        season: normalizeSeasonArray(item.season),
        brand: item.brand ?? null,
        size: item.size ?? null,
        notes: item.notes ?? null,
        image_path: null,
        is_favorite: Boolean(item.isFavorite),
      })
      .select(ITEM_SELECT_COLUMNS)
      .single();

    if (insertError) {
      throw new Error(insertError.message);
    }

    let finalRow = data as ItemRow;
    let signedUrl: string | undefined;

    if (item.imageUri) {
      let uploadedPath: string | null = null;
      try {
        uploadedPath = await uploadItemPhoto(userId, finalRow.id, item.imageUri);

        const { data: updatedRow, error: pathError } = await supabase
          .from("items")
          .update({ image_path: uploadedPath })
          .eq("id", finalRow.id)
          .eq("user_id", userId)
          .select(ITEM_SELECT_COLUMNS)
          .single();

        if (pathError) {
          throw new Error(pathError.message);
        }

        finalRow = updatedRow as ItemRow;
        signedUrl = await getSignedItemPhotoUrl(uploadedPath);
      } catch (err) {
        if (uploadedPath) {
          await deleteItemPhoto(uploadedPath);
        }
        await supabase
          .from("items")
          .delete()
          .eq("id", finalRow.id)
          .eq("user_id", userId);
        throw err;
      }
    }

    setItems((current) => [...current, mapRowToItem(finalRow, signedUrl)]);
  }

  async function updateItem(
    id: string,
    updates: Partial<Omit<WardrobeItem, "id">>
  ) {
    if (!userId) {
      throw new Error("You must be signed in to update items.");
    }

    const existingItem = items.find((entry) => entry.id === id);
    const previousPath = existingItem?.imagePath ?? null;
    const previousSignedUri = existingItem?.imageUri;

    const dbUpdates: Record<string, unknown> = {};
    if (updates.name !== undefined) dbUpdates.name = updates.name;
    if (updates.category !== undefined) {
      dbUpdates.category = normalizeCategory(updates.category);
    }
    if ("type" in updates) dbUpdates.type = updates.type ?? null;
    if (updates.color !== undefined) dbUpdates.color = updates.color;
    if (updates.colorName !== undefined) dbUpdates.color_name = updates.colorName;
    if ("colorHex" in updates) {
      dbUpdates.color_hex = updates.colorHex ?? null;
    }
    if ("style" in updates) dbUpdates.style = normalizeOptionArray(updates.style);
    if ("season" in updates) dbUpdates.season = normalizeSeasonArray(updates.season);
    if ("brand" in updates) dbUpdates.brand = updates.brand ?? null;
    if ("size" in updates) dbUpdates.size = updates.size ?? null;
    if ("notes" in updates) dbUpdates.notes = updates.notes ?? null;
    if (updates.isFavorite !== undefined) {
      dbUpdates.is_favorite = updates.isFavorite;
    }

    const photoFieldProvided = "imageUri" in updates;
    const nextImageUri = updates.imageUri;
    let nextSignedUrl = previousSignedUri;
    let pathToDeleteAfterUpdate: string | null = null;

    if (photoFieldProvided) {
      if (!nextImageUri) {
        dbUpdates.image_path = null;
        nextSignedUrl = undefined;
        if (previousPath) {
          pathToDeleteAfterUpdate = previousPath;
        }
      } else if (nextImageUri !== previousSignedUri) {
        const uploadedPath = await uploadItemPhoto(userId, id, nextImageUri);
        dbUpdates.image_path = uploadedPath;
        nextSignedUrl = await getSignedItemPhotoUrl(uploadedPath);
        if (previousPath && previousPath !== uploadedPath) {
          pathToDeleteAfterUpdate = previousPath;
        }
      }
    }

    const { data, error: updateError } = await supabase
      .from("items")
      .update(dbUpdates)
      .eq("id", id)
      .eq("user_id", userId)
      .select(ITEM_SELECT_COLUMNS)
      .single();

    if (updateError) {
      throw new Error(updateError.message);
    }

    if (pathToDeleteAfterUpdate) {
      await deleteItemPhoto(pathToDeleteAfterUpdate);
    }

    const mapped = mapRowToItem(data as ItemRow, nextSignedUrl);
    setItems((current) =>
      current.map((item) => (item.id === id ? mapped : item))
    );
  }

  async function deleteItem(id: string) {
    if (!userId) {
      throw new Error("You must be signed in to delete items.");
    }

    const existingItem = items.find((entry) => entry.id === id);

    const { error: deleteError } = await supabase
      .from("items")
      .delete()
      .eq("id", id)
      .eq("user_id", userId);

    if (deleteError) {
      throw new Error(deleteError.message);
    }

    if (existingItem?.imagePath) {
      await deleteItemPhoto(existingItem.imagePath);
    }

    setItems((current) => current.filter((item) => item.id !== id));
  }

  async function toggleFavorite(id: string) {
    if (!userId) return;

    const target = items.find((item) => item.id === id);
    if (!target) return;

    const previousFavorite = Boolean(target.isFavorite);
    const nextFavorite = !previousFavorite;

    setItems((current) =>
      current.map((item) =>
        item.id === id ? { ...item, isFavorite: nextFavorite } : item
      )
    );

    const { error: updateError } = await supabase
      .from("items")
      .update({ is_favorite: nextFavorite })
      .eq("id", id)
      .eq("user_id", userId);

    if (updateError) {
      setItems((current) =>
        current.map((item) =>
          item.id === id ? { ...item, isFavorite: previousFavorite } : item
        )
      );
      Alert.alert("Could not update favorite", updateError.message);
    }
  }

  return (
    <WardrobeContext.Provider
      value={{
        items,
        outfitFeedback,
        isLoading,
        error,
        refreshItems,
        submitOutfitFeedback,
        addItem,
        updateItem,
        deleteItem,
        toggleFavorite,
      }}
    >
      {children}
    </WardrobeContext.Provider>
  );
}

export function useWardrobe() {
  const value = useContext(WardrobeContext);
  if (!value) throw new Error("useWardrobe must be used inside WardrobeProvider");
  return value;
}
