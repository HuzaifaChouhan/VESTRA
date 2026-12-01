import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

export default function Index() {
  return (
    <View style={styles.container}>
      <Text>Wardrobe</Text>
      <Pressable style={styles.button} onPress={() => router.push("/add-item")}>
        <Text style={styles.buttonText}>+ Add item</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: "center", justifyContent: "center", gap: 16 },
  button: { backgroundColor: "#111111", paddingVertical: 12, paddingHorizontal: 20 },
  buttonText: { color: "#ffffff" },
});