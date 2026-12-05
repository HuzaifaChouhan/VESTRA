import { router } from "expo-router";

import { OutfitForm, type OutfitFormValues } from "@/components/OutfitForm";
import { useOutfits } from "@/outfits/OutfitsProvider";

export default function CreateOutfitScreen() {
  const { addOutfit } = useOutfits();

  async function handleSave(values: OutfitFormValues) {
    await addOutfit(values);
    router.back();
  }

  return <OutfitForm submitLabel="Save outfit" onSubmit={handleSave} />;
}
