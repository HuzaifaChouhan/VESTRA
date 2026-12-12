import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Stack, router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet } from "react-native";

import { ItemForm, type ItemFormValues } from "@/components/ItemForm";
import { PhotoTutorialModal } from "@/components/PhotoTutorialModal";
import { PHOTO_TUTORIAL_STORAGE_KEY } from "@/constants/photoTutorial";
import { useTheme } from "@/theme/ThemeProvider";
import { useWardrobe } from "@/wardrobe/WardrobeProvider";

export default function AddItemScreen() {
  const { colors } = useTheme();
  const { addItem } = useWardrobe();
  const [tutorialOpen, setTutorialOpen] = useState(false);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(PHOTO_TUTORIAL_STORAGE_KEY)
      .then((value) => {
        if (active && value !== "true") {
          setTutorialOpen(true);
        }
      })
      .catch(() => {
        if (active) setTutorialOpen(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCloseTutorial = useCallback(() => {
    setTutorialOpen(false);
    void AsyncStorage.setItem(PHOTO_TUTORIAL_STORAGE_KEY, "true").catch(() => {});
  }, []);

  async function handleSave(values: ItemFormValues) {
    await addItem(values);
    router.back();
  }

  return (
    <>
      <Stack.Screen
        options={{
          headerShown: true,
          title: "Add item",
          headerRight: () => (
            <Pressable
              onPress={() => setTutorialOpen(true)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Open photo tips"
              style={({ pressed }) => [
                styles.helpButton,
                pressed && styles.helpPressed,
              ]}
            >
              <Ionicons
                name="help-circle-outline"
                size={24}
                color={colors.text}
              />
            </Pressable>
          ),
        }}
      />
      <ItemForm
        submitLabel="Save item"
        onSubmit={handleSave}
        enableBackgroundRemoval
      />
      <PhotoTutorialModal
        visible={tutorialOpen}
        onClose={handleCloseTutorial}
      />
    </>
  );
}

const styles = StyleSheet.create({
  helpButton: {
    padding: 4,
    marginRight: 2,
  },
  helpPressed: {
    opacity: 0.7,
  },
});
