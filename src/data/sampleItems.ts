export type Category = "Tops" | "Bottoms" | "Outerwear" | "Shoes" | "Accessories";

export const CATEGORIES: Category[] = [
  "Tops",
  "Bottoms",
  "Outerwear",
  "Shoes",
  "Accessories",
];

export type WardrobeItem = {
  id: string;
  name: string;
  category: Category;
  color: string; // hex, used for the placeholder tile
  colorName: string;
  imageUri?: string; // the "?" means optional: sample items have no photo
};

export const SAMPLE_ITEMS: WardrobeItem[] = [
  { id: "1", name: "White Oxford Shirt", category: "Tops", color: "#EDE6D8", colorName: "White" },
  { id: "2", name: "Black Crew Tee", category: "Tops", color: "#3A343B", colorName: "Black" },
  { id: "3", name: "Striped Linen Shirt", category: "Tops", color: "#9DB4C0", colorName: "Blue" },
  { id: "4", name: "Slim Blue Jeans", category: "Bottoms", color: "#5B7DB1", colorName: "Blue" },
  { id: "5", name: "Beige Chinos", category: "Bottoms", color: "#C9B79C", colorName: "Beige" },
  { id: "6", name: "Charcoal Trousers", category: "Bottoms", color: "#55505A", colorName: "Grey" },
  { id: "7", name: "Denim Jacket", category: "Outerwear", color: "#6F8FBF", colorName: "Blue" },
  { id: "8", name: "Olive Bomber", category: "Outerwear", color: "#7D8460", colorName: "Green" },
  { id: "9", name: "White Sneakers", category: "Shoes", color: "#F1ECE2", colorName: "White" },
  { id: "10", name: "Brown Loafers", category: "Shoes", color: "#8A5A3C", colorName: "Brown" },
  { id: "11", name: "Leather Belt", category: "Accessories", color: "#6B4A33", colorName: "Brown" },
  { id: "12", name: "Purple Scarf", category: "Accessories", color: "#A074F5", colorName: "Purple" },
];