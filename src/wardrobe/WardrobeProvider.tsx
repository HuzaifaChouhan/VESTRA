import { SAMPLE_ITEMS, type WardrobeItem } from "@/data/sampleItems";
import { createContext, useContext, useState, type ReactNode } from "react";

type WardrobeContextValue = {
  items: WardrobeItem[];
  addItem: (item: Omit<WardrobeItem, "id">) => void;
};

const WardrobeContext = createContext<WardrobeContextValue | null>(null);

export function WardrobeProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<WardrobeItem[]>(SAMPLE_ITEMS);

  function addItem(item: Omit<WardrobeItem, "id">) {
    const newItem: WardrobeItem = { ...item, id: Date.now().toString() };
    setItems((current) => [...current, newItem]);
  }

  return (
    <WardrobeContext.Provider value={{ items, addItem }}>
      {children}
    </WardrobeContext.Provider>
  );
}

export function useWardrobe() {
  const value = useContext(WardrobeContext);
  if (!value) throw new Error("useWardrobe must be used inside WardrobeProvider");
  return value;
}