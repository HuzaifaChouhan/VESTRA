import { Stack } from "expo-router";

export default function RootLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen
        name="add-item"
        options={{ headerShown: true, title: "Add item" }}
      />
    </Stack>
  );
}