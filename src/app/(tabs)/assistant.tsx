import { StyleSheet, Text, View } from "react-native";

export default function AssistantScreen() {
  return (
    <View style={styles.container}>
      <Text>Assistant</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: "center", justifyContent: "center" },
});