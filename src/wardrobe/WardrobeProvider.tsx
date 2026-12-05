import { createContext, useContext, type ReactNode } from "react";

import { SAMPLE_ITEMS, type WardrobeItem } from "@/data/sampleItems";
import { usePersistedState } from "@/storage/usePersistedState";

type WardrobeContextValue = {
  items: WardrobeItem[];
  addItem: (item: Omit<WardrobeItem, "id">) => void;
  updateItem: (id: string, updates: Partial<Omit<WardrobeItem, "id">>) => void;
  deleteItem: (id: string) => void;
};

const WardrobeContext = createContext<WardrobeContextValue | null>(null);

export function WardrobeProvider({ children }: { children: ReactNode }) {
  const [items, setItems, loaded] = usePersistedState<WardrobeItem[]>(
    "vestra.items",
    SAMPLE_ITEMS
  );

  function addItem(item: Omit<WardrobeItem, "id">) {
    const newItem: WardrobeItem = { ...item, id: Date.now().toString() };
    setItems((current) => [...current, newItem]);
  }

  function updateItem(id: string, updates: Partial<Omit<WardrobeItem, "id">>) {
    setItems((current) =>
      current.map((item) => (item.id === id ? { ...item, ...updates } : item))
    );
  }

  function deleteItem(id: string) {
    setItems((current) => current.filter((item) => item.id !== id));
  }

  // Wait for saved data to load, so the screens never flash the sample items.
  if (!loaded) return null;

  return (
    <WardrobeContext.Provider value={{ items, addItem, updateItem, deleteItem }}>
      {children}
    </WardrobeContext.Provider>
  );
}

export function useWardrobe() {
  const value = useContext(WardrobeContext);
  if (!value) throw new Error("useWardrobe must be used inside WardrobeProvider");
  return value;
}