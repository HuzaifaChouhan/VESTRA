import { createContext, useContext, type ReactNode } from "react";

import { SAMPLE_OUTFITS, type Outfit } from "@/data/sampleOutfits";
import { usePersistedState } from "@/storage/usePersistedState";

export type OutfitInput = Omit<Outfit, "id">;

type OutfitsContextValue = {
  outfits: Outfit[];
  addOutfit: (outfit: OutfitInput) => void;
  updateOutfit: (id: string, updates: Partial<OutfitInput>) => void;
  deleteOutfit: (id: string) => void;
  toggleFavorite: (id: string) => void;
};

const OutfitsContext = createContext<OutfitsContextValue | null>(null);

export function OutfitsProvider({ children }: { children: ReactNode }) {
  const [outfits, setOutfits, loaded] = usePersistedState<Outfit[]>(
    "vestra.outfits",
    SAMPLE_OUTFITS
  );

  function addOutfit(outfit: OutfitInput) {
    const newOutfit: Outfit = {
      ...outfit,
      id: Date.now().toString(),
      isFavorite: outfit.isFavorite ?? false,
    };
    setOutfits((current) => [...current, newOutfit]);
  }

  function updateOutfit(id: string, updates: Partial<OutfitInput>) {
    setOutfits((current) =>
      current.map((outfit) =>
        outfit.id === id ? { ...outfit, ...updates } : outfit
      )
    );
  }

  function deleteOutfit(id: string) {
    setOutfits((current) => current.filter((outfit) => outfit.id !== id));
  }

  function toggleFavorite(id: string) {
    setOutfits((current) =>
      current.map((outfit) =>
        outfit.id === id
          ? { ...outfit, isFavorite: !outfit.isFavorite }
          : outfit
      )
    );
  }

  // Wait for saved data to load, so the screens never flash the sample outfits.
  if (!loaded) return null;

  return (
    <OutfitsContext.Provider
      value={{ outfits, addOutfit, updateOutfit, deleteOutfit, toggleFavorite }}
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
