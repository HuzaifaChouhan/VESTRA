export type Outfit = {
  id: string;
  name: string;
  occasion: string;
  itemIds: string[]; // ids from WardrobeItem
  isFavorite?: boolean;
};

export const OUTFIT_OCCASIONS = [
  "Everyday",
  "Work",
  "Casual",
  "Dinner",
  "Formal",
  "Sport",
  "Travel",
] as const;

export const SAMPLE_OUTFITS: Outfit[] = [
  { id: "o1", name: "Casual Friday", occasion: "Work", itemIds: ["1", "4", "9"], isFavorite: false },
  { id: "o2", name: "Weekend Layers", occasion: "Casual", itemIds: ["2", "7", "5"], isFavorite: false },
  { id: "o3", name: "Smart Evening", occasion: "Dinner", itemIds: ["3", "6", "10"], isFavorite: false },
  { id: "o4", name: "Chilly Day", occasion: "Everyday", itemIds: ["2", "8", "4"], isFavorite: false },
];