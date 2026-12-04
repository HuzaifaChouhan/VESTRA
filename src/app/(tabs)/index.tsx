import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { useTheme } from "@/theme/ThemeProvider";

export default function Index() {
  const { colors } = useTheme();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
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
  container: { flex: 1, alignItems: "center", justifyContent: "center", gap: 16 },
  button: { paddingVertical: 12, paddingHorizontal: 20 },
});