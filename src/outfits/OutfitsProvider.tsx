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
import type { Outfit } from "@/constants/wardrobe";
import { supabase } from "@/lib/supabase";

export type OutfitInput = Omit<Outfit, "id" | "createdAt">;

type OutfitItemRow = {
  item_id: string;
  position: number;
};

type OutfitRow = {
  id: string;
  name: string;
  occasion: string;
  is_favorite: boolean;
  created_at?: string;
  outfit_items?: OutfitItemRow[] | null;
};

type OutfitsContextValue = {
  outfits: Outfit[];
  isLoading: boolean;
  error: string | null;
  refreshOutfits: () => Promise<boolean>;
  addOutfit: (outfit: OutfitInput) => Promise<void>;
  updateOutfit: (id: string, updates: Partial<OutfitInput>) => Promise<void>;
  deleteOutfit: (id: string) => Promise<void>;
  toggleFavorite: (id: string) => Promise<void>;
};

const OutfitsContext = createContext<OutfitsContextValue | null>(null);

function mapRowToOutfit(row: OutfitRow): Outfit {
  const sortedItems = [...(row.outfit_items ?? [])].sort(
    (a, b) => a.position - b.position
  );
  return {
    id: row.id,
    name: row.name,
    occasion: row.occasion,
    isFavorite: row.is_favorite,
    createdAt: row.created_at,
    itemIds: sortedItems.map((entry) => entry.item_id),
  };
}

export function OutfitsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const [outfits, setOutfits] = useState<Outfit[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshOutfits = useCallback(async (): Promise<boolean> => {
    if (!userId) {
      setOutfits([]);
      setError(null);
      setIsLoading(false);
      return true;
    }

    setIsLoading(true);
    setError(null);

    try {
      const { data, error: fetchError } = await supabase
        .from("outfits")
        .select(
          "id, name, occasion, is_favorite, created_at, outfit_items(item_id, position)"
        )
        .eq("user_id", userId)
        .order("created_at", { ascending: true });

      if (fetchError) {
        setError(fetchError.message);
        return false;
      }

      setOutfits(((data ?? []) as OutfitRow[]).map(mapRowToOutfit));
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load outfits.");
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    void refreshOutfits();
  }, [refreshOutfits]);

  async function addOutfit(outfit: OutfitInput) {
    if (!userId) {
      throw new Error("You must be signed in to create outfits.");
    }

    const uniqueItemIds = Array.from(new Set(outfit.itemIds));

    const { data, error: insertError } = await supabase
      .from("outfits")
      .insert({
        user_id: userId,
        name: outfit.name,
        occasion: outfit.occasion,
        is_favorite: outfit.isFavorite ?? false,
      })
      .select("id, name, occasion, is_favorite, created_at")
      .single();

    if (insertError) {
      throw new Error(insertError.message);
    }

    if (uniqueItemIds.length > 0) {
      const joinRows = uniqueItemIds.map((itemId, index) => ({
        outfit_id: data.id,
        item_id: itemId,
        position: index,
      }));

      const { error: joinError } = await supabase
        .from("outfit_items")
        .insert(joinRows);

      if (joinError) {
        // Clean up the outfit row if linking pieces failed.
        await supabase
          .from("outfits")
          .delete()
          .eq("id", data.id)
          .eq("user_id", userId);
        throw new Error(joinError.message);
      }
    }

    const created: Outfit = {
      id: data.id,
      name: data.name,
      occasion: data.occasion,
      isFavorite: data.is_favorite,
      createdAt: data.created_at,
      itemIds: uniqueItemIds,
    };

    setOutfits((current) => [...current, created]);
  }

  async function updateOutfit(id: string, updates: Partial<OutfitInput>) {
    if (!userId) {
      throw new Error("You must be signed in to update outfits.");
    }

    const dbUpdates: Record<string, unknown> = {};
    if (updates.name !== undefined) dbUpdates.name = updates.name;
    if (updates.occasion !== undefined) dbUpdates.occasion = updates.occasion;
    if (updates.isFavorite !== undefined) {
      dbUpdates.is_favorite = updates.isFavorite;
    }

    let updatedName: string | undefined;
    let updatedOccasion: string | undefined;
    let updatedFavorite: boolean | undefined;
    let updatedCreatedAt: string | undefined;

    if (Object.keys(dbUpdates).length > 0) {
      const { data, error: updateError } = await supabase
        .from("outfits")
        .update(dbUpdates)
        .eq("id", id)
        .eq("user_id", userId)
        .select("id, name, occasion, is_favorite, created_at")
        .single();

      if (updateError) {
        throw new Error(updateError.message);
      }

      updatedName = data.name;
      updatedOccasion = data.occasion;
      updatedFavorite = data.is_favorite;
      updatedCreatedAt = data.created_at;
    }

    let uniqueItemIds: string[] | undefined;
    if (updates.itemIds !== undefined) {
      uniqueItemIds = Array.from(new Set(updates.itemIds));

      const { error: deleteJoinError } = await supabase
        .from("outfit_items")
        .delete()
        .eq("outfit_id", id);

      if (deleteJoinError) {
        throw new Error(deleteJoinError.message);
      }

      if (uniqueItemIds.length > 0) {
        const joinRows = uniqueItemIds.map((itemId, index) => ({
          outfit_id: id,
          item_id: itemId,
          position: index,
        }));

        const { error: insertJoinError } = await supabase
          .from("outfit_items")
          .insert(joinRows);

        if (insertJoinError) {
          throw new Error(insertJoinError.message);
        }
      }
    }

    setOutfits((current) =>
      current.map((outfit) =>
        outfit.id === id
          ? {
              ...outfit,
              name: updatedName ?? outfit.name,
              occasion: updatedOccasion ?? outfit.occasion,
              isFavorite: updatedFavorite ?? outfit.isFavorite,
              createdAt: updatedCreatedAt ?? outfit.createdAt,
              itemIds: uniqueItemIds ?? outfit.itemIds,
            }
          : outfit
      )
    );
  }

  async function deleteOutfit(id: string) {
    if (!userId) {
      throw new Error("You must be signed in to delete outfits.");
    }

    const { error: deleteError } = await supabase
      .from("outfits")
      .delete()
      .eq("id", id)
      .eq("user_id", userId);

    if (deleteError) {
      throw new Error(deleteError.message);
    }

    setOutfits((current) => current.filter((outfit) => outfit.id !== id));
  }

  async function toggleFavorite(id: string) {
    if (!userId) return;

    const target = outfits.find((outfit) => outfit.id === id);
    if (!target) return;

    const previousFavorite = Boolean(target.isFavorite);
    const nextFavorite = !previousFavorite;

    setOutfits((current) =>
      current.map((outfit) =>
        outfit.id === id ? { ...outfit, isFavorite: nextFavorite } : outfit
      )
    );

    const { error: updateError } = await supabase
      .from("outfits")
      .update({ is_favorite: nextFavorite })
      .eq("id", id)
      .eq("user_id", userId);

    if (updateError) {
      setOutfits((current) =>
        current.map((outfit) =>
          outfit.id === id
            ? { ...outfit, isFavorite: previousFavorite }
            : outfit
        )
      );
      Alert.alert("Could not update favorite", updateError.message);
    }
  }

  return (
    <OutfitsContext.Provider
      value={{
        outfits,
        isLoading,
        error,
        refreshOutfits,
        addOutfit,
        updateOutfit,
        deleteOutfit,
        toggleFavorite,
      }}
    >
      {children}
    </OutfitsContext.Provider>
  );
}

export function useOutfits() {
  const value = useContext(OutfitsContext);
  if (!value) {
    throw new Error("useOutfits must be used inside OutfitsProvider");
  }
  return value;
}
