import { StyleSheet, Text, View } from "react-native";

export default function OutfitsScreen() {
  return (
    <View style={styles.container}>
      <Text>Outfits</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: "center", justifyContent: "center" },
});