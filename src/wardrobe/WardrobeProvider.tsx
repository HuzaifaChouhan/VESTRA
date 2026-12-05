import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import { useAuth } from "@/auth/AuthProvider";
import type { Category, WardrobeItem } from "@/constants/wardrobe";
import { supabase } from "@/lib/supabase";
import {
  deleteItemPhoto,
  getSignedItemPhotoUrl,
  getSignedItemPhotoUrls,
  uploadItemPhoto,
} from "@/storage/itemPhotos";

type ItemRow = {
  id: string;
  name: string;
  category: Category;
  color: string;
  color_name: string;
  image_path: string | null;
};

type WardrobeContextValue = {
  items: WardrobeItem[];
  isLoading: boolean;
  error: string | null;
  refreshItems: () => Promise<void>;
  addItem: (item: Omit<WardrobeItem, "id">) => Promise<void>;
  updateItem: (
    id: string,
    updates: Partial<Omit<WardrobeItem, "id">>
  ) => Promise<void>;
  deleteItem: (id: string) => Promise<void>;
};

const WardrobeContext = createContext<WardrobeContextValue | null>(null);

function mapRowToItem(row: ItemRow, signedUrl?: string): WardrobeItem {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    color: row.color,
    colorName: row.color_name,
    imagePath: row.image_path,
    imageUri: signedUrl,
  };
}

export function WardrobeProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const [items, setItems] = useState<WardrobeItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshItems = useCallback(async () => {
    if (!userId) {
      setItems([]);
      setError(null);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const { data, error: fetchError } = await supabase
        .from("items")
        .select("id, name, category, color, color_name, image_path")
        .eq("user_id", userId)
        .order("created_at", { ascending: true });

      if (fetchError) {
        setError(fetchError.message);
        return;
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
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load wardrobe.");
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    void refreshItems();
  }, [refreshItems]);

  async function addItem(item: Omit<WardrobeItem, "id">) {
    if (!userId) {
      throw new Error("You must be signed in to add items.");
    }

    const { data, error: insertError } = await supabase
      .from("items")
      .insert({
        user_id: userId,
        name: item.name,
        category: item.category,
        color: item.color,
        color_name: item.colorName,
        image_path: null,
      })
      .select("id, name, category, color, color_name, image_path")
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
          .select("id, name, category, color, color_name, image_path")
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
    if (updates.category !== undefined) dbUpdates.category = updates.category;
    if (updates.color !== undefined) dbUpdates.color = updates.color;
    if (updates.colorName !== undefined) dbUpdates.color_name = updates.colorName;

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
      .select("id, name, category, color, color_name, image_path")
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

  return (
    <WardrobeContext.Provider
      value={{
        items,
        isLoading,
        error,
        refreshItems,
        addItem,
        updateItem,
        deleteItem,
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
