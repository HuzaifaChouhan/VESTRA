export type Outfit = {
  id: string;
  name: string;
  occasion: string;
  itemIds: string[]; // ids from SAMPLE_ITEMS
};

export const SAMPLE_OUTFITS: Outfit[] = [
  { id: "o1", name: "Casual Friday", occasion: "Work", itemIds: ["1", "4", "9"] },
  { id: "o2", name: "Weekend Layers", occasion: "Casual", itemIds: ["2", "7", "5"] },
  { id: "o3", name: "Smart Evening", occasion: "Dinner", itemIds: ["3", "6", "10"] },
  { id: "o4", name: "Chilly Day", occasion: "Everyday", itemIds: ["2", "8", "4"] },
];