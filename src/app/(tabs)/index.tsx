import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { useTheme } from "@/theme/ThemeProvider";

export default function Index() {
  const { colors } = useTheme();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View
        pointerEvents="none"
        style={[styles.orb, styles.orbTop, { backgroundColor: colors.primary }]}
      />
      <View
        pointerEvents="none"
        style={[styles.orb, styles.orbBottom, { backgroundColor: colors.accent }]}
      />

      <Text style={{ color: colors.text }}>Wardrobe</Text>
      <Pressable
        style={[styles.button, { backgroundColor: colors.primary }]}
        onPress={() => router.push("/add-item")}
      >
        <Text style={{ color: colors.onPrimary }}>+ Add item</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    overflow: "hidden",
  },
  button: { paddingVertical: 12, paddingHorizontal: 20 },
  orb: {
    position: "absolute",
    width: 260,
    height: 260,
    borderRadius: 130,
    opacity: 0.35,
  },
  orbTop: { top: 40, left: -90 },
  orbBottom: { bottom: 10, right: -90 },
});