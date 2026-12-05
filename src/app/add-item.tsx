import { router } from "expo-router";

import { ItemForm, type ItemFormValues } from "@/components/ItemForm";
import { useWardrobe } from "@/wardrobe/WardrobeProvider";

export default function AddItemScreen() {
  const { addItem } = useWardrobe();

  function handleSave(values: ItemFormValues) {
    addItem(values);
    router.back();
  }

  return <ItemForm submitLabel="Save item" onSubmit={handleSave} />;
}
