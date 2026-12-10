import { router } from "expo-router";

import { ItemForm, type ItemFormValues } from "@/components/ItemForm";
import { useWardrobe } from "@/wardrobe/WardrobeProvider";

export default function AddItemScreen() {
  const { addItem } = useWardrobe();

  async function handleSave(values: ItemFormValues) {
    await addItem(values);
    router.back();
  }

  return <ItemForm submitLabel="Save item" onSubmit={handleSave} enableBackgroundRemoval />;
}
