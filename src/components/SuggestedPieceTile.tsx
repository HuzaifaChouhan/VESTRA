import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { FadeInImage } from "@/components/Skeleton";
import {
  CATEGORY_ICONS,
  ITEM_IMAGE_BG,
  ITEM_IMAGE_BORDER,
} from "@/constants/itemOptions";
import { RADIUS } from "@/constants/radius";
import type { WardrobeItem } from "@/constants/wardrobe";
import { useTheme } from "@/theme/ThemeProvider";

export function SuggestedPieceTile({
  piece,
  onBeforeNavigate,
}: {
  piece: WardrobeItem;
  onBeforeNavigate?: () => void;
}) {
  const { colors } = useTheme();
  const [imageLoaded, setImageLoaded] = useState(false);
  const showLoadedSurface = Boolean(piece.imageUri && imageLoaded);

  return (
    <Pressable
      onPress={() => {
        onBeforeNavigate?.();
        router.push({
          pathname: "/item/[id]",
          params: { id: piece.id },
        });
      }}
      accessibilityRole="button"
      accessibilityLabel={piece.name}
      style={({ pressed }) => [
        styles.card,
        showLoadedSurface
          ? {
              backgroundColor: ITEM_IMAGE_BG,
              borderWidth: 1,
              borderColor: ITEM_IMAGE_BORDER,
            }
          : {
              backgroundColor: colors.surfaceAlt,
            },
        pressed && styles.pressed,
      ]}
    >
      {piece.imageUri ? (
        <FadeInImage
          uri={piece.imageUri}
          resizeMode="contain"
          borderRadius={RADIUS.sharp}
          containerStyle={styles.imageWrap}
          onLoadStateChange={setImageLoaded}
          fallback={
            <View style={styles.fallbackCenter}>
              <Ionicons
                name={CATEGORY_ICONS[piece.category]}
                size={22}
                color={colors.textMuted}
              />
            </View>
          }
        />
      ) : (
        <Ionicons
          name={CATEGORY_ICONS[piece.category]}
          size={22}
          color={colors.textMuted}
        />
      )}
      <View style={styles.tag}>
        <Text style={styles.tagText} numberOfLines={1}>
          {piece.name}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: 62,
    maxWidth: 88,
    height: 92,
    borderRadius: RADIUS.sharp,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  imageWrap: {
    padding: 4,
    paddingBottom: 20,
  },
  fallbackCenter: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  tag: {
    position: "absolute",
    left: 4,
    right: 4,
    bottom: 4,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
    backgroundColor: "rgba(22, 18, 29, 0.72)",
    alignItems: "center",
  },
  tagText: {
    color: "#FFFFFF",
    fontSize: 9,
    fontWeight: "700",
  },
  pressed: { opacity: 0.78 },
});
